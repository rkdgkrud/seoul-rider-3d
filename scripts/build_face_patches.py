#!/usr/bin/env python3
"""v65 — 성형 초상화(face_*.webp)에서 순수 얼굴(눈·코·입·눈썹·볼·턱선)만
투명 알파 페더로 추출해 기본 아바타(female_base / male_base)의 얼굴 좌표에
1:1 정합한 전체 캔버스 레이어(face_patch_*.webp)를 생성한다.

- 헤어·어깨·옷 영역은 타원형 소프트 마스크(가장자리 페더) 밖으로 완전히 제거
- 여성: 540×720 투명 RGBA · 남성: 276×720 투명 RGBA
- 런타임(dating.js)은 이 레이어를 각 코디의 얼굴 앵커/스케일(FIT_FACE_CAL)에
  맞춰 outfit 이미지 위에 비균일 스케일로 겹쳐 옷·헤어는 그대로 두고 얼굴만 바꾼다.
"""
import os, sys
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AV = os.path.join(ROOT, 'assets', 'avatars')

# 기준(base) 얼굴 기하 — female_base.webp / male_base.webp 실측(캔버스 px)
BASE = {
    'f': {'w': 540, 'h': 720, 'cx': 271.0, 'emx': 270.5, 'ey': 144.5, 'chin': 177.5, 'rx': 40.0, 'ed': 36.2},
    'm': {'w': 276, 'h': 720, 'cx': 122.5, 'emx': 120.5, 'ey': 78.0, 'chin': 112.5, 'rx': 37.5, 'ed': 33.2},
}

# 원본 초상화(540×720) 실측 — cx: 얼굴 중심 x · ey: 눈동자 중심 y · chin: 턱끝 y · rx: 얼굴 윤곽 반폭
# top(마스크 위쪽) = ey - TOPK*(chin-ey) — 눈썹 위 약간(이마)까지 포함하고 앞머리·헤어는 최대한 제외
TOPK = 0.30
SRC = {
    'f1_cat_chic':     {'g': 'f', 'cx': 267.0, 'ey': 345.0, 'chin': 470.0, 'rx': 103.0, 'exl': 205.0, 'exr': 328.0, 'bth': 0.052, 'bup': 0.135, 'bbr': (46, 36, 40)},
    'f2_puppy_pure':   {'g': 'f', 'cx': 271.5, 'ey': 320.0, 'chin': 425.0, 'rx': 108.0, 'exl': 219.0, 'exr': 324.0, 'bth': 0.050, 'bup': 0.130, 'bbr': (92, 62, 52)},
    'f3_juicy_doll':   {'g': 'f', 'cx': 270.0, 'ey': 333.0, 'chin': 447.0, 'rx': 116.0, 'exl': 203.0, 'exr': 337.0, 'bth': 0.050, 'bup': 0.130, 'bbr': (86, 61, 52)},
    'f4_girlcrush_smoky': {'g': 'f', 'cx': 270.5, 'ey': 353.0, 'chin': 460.0, 'rx': 116.0, 'exl': 210.0, 'exr': 332.0, 'bth': 0.048, 'bup': 0.130, 'bbr': (64, 58, 62)},
    'm1_sharp_cold':   {'g': 'm', 'cx': 271.5, 'ey': 321.0, 'chin': 503.0, 'rx': 115.0, 'exl': 205.0, 'exr': 338.0, 'bth': 0.070, 'bup': 0.150, 'bbr': (34, 29, 30)},
    'm2_soft_puppy':   {'g': 'm', 'cx': 266.5, 'ey': 357.0, 'chin': 572.0, 'rx': 122.0, 'exl': 190.0, 'exr': 343.0, 'bth': 0.060, 'bup': 0.135, 'bbr': (96, 69, 48)},
}


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_patch(fid, spec):
    g = spec['g']
    base = BASE[g]
    W, H = base['w'], base['h']
    src = np.array(Image.open(os.path.join(AV, 'face_' + fid + '.webp')).convert('RGBA')).astype(np.float32)
    rgb = src[:, :, :3]
    h, w = rgb.shape[:2]
    d = spec['chin'] - spec['ey']
    cx, ey, chin, rx = spec['cx'], spec['ey'], spec['chin'], spec['rx']

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # 1) 커버리지 타원(순수 얼굴 전체) — 이마부터 턱 아래, 옆은 윤곽보다 6% 넓게
    cov_rx = rx * 1.04
    cov_top = ey - 0.52 * d
    cov_bot = chin + 0.20 * d
    cov_cy = (cov_top + cov_bot) / 2.0
    cov_ry = (cov_bot - cov_top) / 2.0
    r_cov = ((np.abs((xx - cx) / cov_rx) ** 2.6 + np.abs((yy - cov_cy) / cov_ry) ** 2.6)) ** (1.0 / 2.6)

    # 2) 보존할 실제 이목구비(코어) = 두 눈(눈꺼풀·속눈썹) + 아래 얼굴(코·입·턱·안쪽 볼)
    #    앞머리·옆머리·눈썹 위 이마는 코어에서 제외 → 헤어 픽셀이 섞이지 않는다.
    ed = spec['exr'] - spec['exl']
    def ell(cx0, cy0, rx0, ry0, p=2.0):
        return ((np.abs((xx - cx0) / rx0) ** p + np.abs((yy - cy0) / ry0) ** p)) ** (1.0 / p)
    r_eyeL = ell(spec['exl'], ey + 0.02 * d, 0.31 * ed, 0.17 * d)
    r_eyeR = ell(spec['exr'], ey + 0.02 * d, 0.31 * ed, 0.17 * d)
    # 턱 끝 윤곽선(검은 테두리)은 원본에서 제외 — 입·코·턱 안쪽 피부만 보존
    lower_cy = (ey + 0.15 * d + chin - 0.07 * d) / 2.0
    lower_ry = (chin - 0.07 * d - (ey + 0.15 * d)) / 2.0
    r_low = ell(cx, lower_cy, rx * 0.55, lower_ry, p=2.0)
    m_feat = np.maximum.reduce([
        1.0 - smoothstep((r_eyeL - 0.78) / 0.28),
        1.0 - smoothstep((r_eyeR - 0.78) / 0.28),
        1.0 - smoothstep((r_low - 0.80) / 0.28),
    ])

    # 3) 클린 스킨 플레이트: 보존 코어의 '피부색 픽셀'만 씨앗으로 inpaint
    lum = rgb.mean(axis=2)
    skin_pix = (lum > 150) & (rgb[:, :, 0] > rgb[:, :, 1] - 6) & (rgb[:, :, 1] > 95)
    keep_seed = (m_feat > 0.5) & skin_pix
    x0, y0, x1, y1 = 80, 190, 460, 700
    crop = rgb[y0:y1, x0:x1].astype(np.uint8)
    seed = keep_seed[y0:y1, x0:x1].astype(np.uint8) * 255
    inp_mask = 255 - seed
    # 마스크 0인 곳은 '알려진 픽셀'로 간주되므로 얼굴 밖(헤어·배경)도 반드시 255로 지운다
    plate = cv2.inpaint(crop, inp_mask, 9, cv2.INPAINT_TELEA).astype(np.float32)
    plate_full = rgb.copy()
    plate_full[y0:y1, x0:x1] = plate
    # 4) 피부 플레이트(얼굴 윤곽 기준 스케일)와 이목구비(눈 간격 기준 스케일)를 분리해 정합
    #    → 큰 눈·넓은 얼굴 비율의 초상화를 작은 기본 아바타에 넣어도 눈·코·입 비율이 자연스럽다.
    emx_s = (spec['exl'] + spec['exr']) / 2.0
    sxf = base['ed'] / (spec['exr'] - spec['exl'])
    syf = (base['chin'] - base['ey']) / d
    M_feat = np.array([[sxf, 0, base['emx'] - emx_s * sxf],
                       [0, syf, base['ey'] - ey * syf]], dtype=np.float32)

    # 깨끗한 눈썹을 초상화의 눈썹 색으로 합성(앞머리와 섞인 원본 눈썹 픽셀 대신) — 이목구비 레이어에 포함
    brow = np.zeros((h, w), np.float32)
    for ex, flip in ((spec['exl'], -1.0), (spec['exr'], 1.0)):
        bc_x = ex + flip * 0.025 * ed
        bc_y = ey - spec['bup'] * d
        bw = 0.27 * ed
        th = max(2.0, spec['bth'] * d)
        n = 28
        pts = []
        for i in range(n + 1):
            t = -1.0 + 2.0 * i / n
            bx = bc_x + t * bw
            by = bc_y - (1.0 - t * t) * 0.035 * d + t * flip * (-0.012) * d
            pts.append([bx, by])
        pts = np.array(pts, np.float32)
        for i in range(n):
            t = -1.0 + 2.0 * (i + 0.5) / n
            thick = th * (0.55 + 0.45 * (1.0 - t * t))
            p1 = (int(round(pts[i][0])), int(round(pts[i][1])))
            p2 = (int(round(pts[i + 1][0])), int(round(pts[i + 1][1])))
            cv2.line(brow, p1, p2, 1.0, thickness=max(1, int(round(thick))), lineType=cv2.LINE_AA)
    brow = cv2.GaussianBlur(brow, (0, 0), 1.6)
    brgb = np.array(spec['bbr'], np.float32)   # RGB
    feat_a = np.maximum(m_feat, brow)
    feat_rgb = rgb * m_feat[:, :, None] + (brgb[None, None, :] * brow[:, :, None] * (1.0 - m_feat[:, :, None]))
    feat_rgb = np.where(feat_a[:, :, None] > 0.001, feat_rgb / np.maximum(feat_a[:, :, None], 0.001), 0.0)

    # 5) 커버리지 타원 알파 (안쪽 80% 불투명 → 가장자리 20% 페더)
    alpha = 1.0 - smoothstep((r_cov - 0.84) / 0.16)
    alpha = alpha * np.clip((1.04 - r_cov) / 0.04, 0.0, 1.0)

    # 6) skin warp(윤곽 기준) + feature warp(눈 간격 기준) 합성
    sx = base['rx'] / rx
    sy = (base['chin'] - base['ey']) / d
    M_skin = np.array([[sx, 0, base['cx'] - cx * sx],
                       [0, sy, base['ey'] - ey * sy]], dtype=np.float32)
    skin_w = cv2.warpAffine(plate_full, M_skin, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    f_rgb_w = cv2.warpAffine(feat_rgb, M_feat, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    f_a_w = cv2.warpAffine(feat_a, M_feat, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    f_a_w = np.clip(f_a_w, 0.0, 1.0)
    rgb_w = f_rgb_w * f_a_w[:, :, None] + skin_w * (1.0 - f_a_w[:, :, None])
    a_w = cv2.warpAffine(alpha.astype(np.float32), M_skin, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    a_w = np.clip(a_w, 0.0, 1.0)
    out = np.dstack([np.clip(rgb_w, 0, 255), a_w * 255.0]).astype(np.uint8)
    out[out[:, :, 3] == 0] = 0
    dst = os.path.join(AV, 'face_patch_' + fid + '.webp')
    Image.fromarray(out, 'RGBA').save(dst, 'WEBP', quality=92, method=6)
    ys, xs = np.where(out[:, :, 3] > 8)
    print('%-20s -> %s %dx%d %.1fKB opaque=%d bbox=(%d,%d,%d,%d)' % (
        fid, os.path.basename(dst), W, H, os.path.getsize(dst) / 1024.0, int((out[:, :, 3] > 8).sum()),
        int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())))


if __name__ == '__main__':
    for fid, spec in SRC.items():
        make_patch(fid, spec)
