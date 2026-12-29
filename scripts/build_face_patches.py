#!/usr/bin/env python3
"""v66 — 성형 얼굴 패치 '뷰티 리터칭' 재제작 (얼굴 통짜 스티커 폐지 → 이목구비 미니 소프트 스탬프 2레이어)

v65 의 통짜 얼굴 타원(넓은 볼·턱 피부 inpaint 판)을 버리고, 초상화에서
①  눈(아이라인·속눈썹·눈동자·음영)  → face_patch_<id>.webp  (좌우 눈 타원 2개)
②  입술(레드립/코랄립/글로스립 ...)  → face_lips_<id>.webp   (입 타원 1개)
만 각각 '타이트한 소프트 타원 마스크'로 추출한다.

- 볼·턱·이마·헤어·어깨는 전혀 건드리지 않는다 → 베이스 캐릭터의 원래 갸름한 얼굴형 유지
- 눈 밑/눈꺼풀 번짐(inpaint 아티팩트) 없음 — inpaint 자체를 하지 않는다(원본 픽셀 그대로)
- 피부톤 자동 정합: 초상화 피부 평균 색을 베이스(female_base/male_base) 얼굴 피부 평균에
  채널별 gain 으로 맞추되, 눈동자·속눈썹·입술 같은 '진한 픽셀'은 gain 을 덜 먹여 메이크업 색 보존
- 알파 = 타원 페더 × max(코어(베이스의 원래 이목구비를 덮는 최소 타원), 특징(feature) 마스크)
  → 피부는 대부분 투명하게 남아 베이스 피부가 그대로 비치고, 이목구비만 얹힌다(스티커 느낌 0)
- 런타임(dating.js)은 눈 레이어를 '눈 중심·눈 간격(FIT_FACE_CAL.ed)' 에, 입술 레이어를
  '입 중심·입 폭(mx/my/mw)' 에 각각 앵커해 옷 이미지 위에 합성한다.
"""
import os
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AV = os.path.join(ROOT, 'assets', 'avatars')

# ── 베이스 캔버스 기하(실측 px) ─────────────────────────────────────────
#  cx/ey: 좌우 눈동자 중점 · ed: 눈동자 간격 · lx/rx: 좌/우 눈동자 x
#  mx/my/mw: 입 중심 x/y · 입 폭
#  eye_*: 눈 스탬프 타원(중심은 ey+eye_dy) · core_*: 베이스 원래 눈을 덮는 최소 타원
#  lip_*: 입 스탬프 타원 · lip_core_*: 베이스 원래 입술을 덮는 최소 타원
BASE = {
    'f': dict(w=540, h=720, cx=270.5, ey=143.65, ed=35.8, lx=252.6, rx=288.4,
              mx=270.35, my=166.15, mw=25.0,   # v67 — 입술 중심 x 실측(270.33) → 눈동자 중점 270.5 와 0.15px 정합
              eye_rx=16.0, eye_ry=10.0, eye_dy=0.6,
              core_rx=9.6, core_ry=6.2, core_dy=0.5,
              lip_rx=17.5, lip_ry=8.8),
    'm': dict(w=276, h=720, cx=121.75, ey=80.5, ed=35.5, lx=104.0, rx=139.5,
              mx=121.8, my=104.0, mw=18.0,    # v67 — 입술 중심 x 실측(121.78) → 눈동자 중점 121.75 와 0.05px 정합
              eye_rx=16.5, eye_ry=9.2, eye_dy=0.6,
              core_rx=11.0, core_ry=6.4, core_dy=0.4,
              lip_rx=18.0, lip_ry=8.6),
}

# ── 초상화 실측(540×720) ───────────────────────────────────────────────
#  l/r: 좌/우 눈동자 중심 · mouth: 입 중심 · lip_k: 입술 스탬프 크기 보정(1=눈 간격 비율 그대로)
SRC = {
    'f1_cat_chic':        dict(g='f', l=(211.0, 341.5), r=(331.0, 340.5), mouth=(278.0, 428.0), lip_k=0.96),
    'f2_puppy_pure':      dict(g='f', l=(220.4, 312.5), r=(322.0, 311.7), mouth=(272.0, 378.0), lip_k=0.82),
    'f3_juicy_doll':      dict(g='f', l=(213.0, 326.0), r=(332.3, 326.0), mouth=(272.0, 413.0), lip_k=0.92),
    'f4_girlcrush_smoky': dict(g='f', l=(214.0, 349.0), r=(330.0, 348.3), mouth=(275.0, 426.0), lip_k=0.86),
    'm1_sharp_cold':      dict(g='m', l=(208.7, 316.3), r=(332.3, 313.7), mouth=(270.0, 437.0), lip_k=0.80),
    'm2_soft_puppy':      dict(g='m', l=(185.0, 354.6), r=(345.0, 355.2), mouth=(272.0, 490.0), lip_k=0.78),
}

FEATHER = 0.76   # 타원 안쪽 76% 는 완전 불투명, 바깥 24% 는 0 까지 부드럽게 페더


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ell_r(xx, yy, cx, cy, rx, ry):
    return np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)


def base_skin_mean(g):
    """베이스 아바타(female_base/male_base) 얼굴 피부 평균 RGB — 눈·입·머리카락 제외"""
    B = BASE[g]
    fn = 'female_base.webp' if g == 'f' else 'male_base.webp'
    im = np.array(Image.open(os.path.join(AV, fn)).convert('RGBA')).astype(np.float32)
    x0, x1 = int(B['cx'] - B['ed'] * 0.95), int(B['cx'] + B['ed'] * 0.95)
    y0, y1 = int(B['ey'] + B['ed'] * 0.22), int(B['my'] - 3)
    reg = im[y0:y1, x0:x1]
    r, gch, b = reg[:, :, 0], reg[:, :, 1], reg[:, :, 2]
    lum = reg[:, :, :3].mean(axis=2)
    m = (reg[:, :, 3] > 220) & (lum > 150) & ((r - gch) < 46)
    return reg[m][:, :3].mean(axis=0)


def base_lip_core(g):
    """베이스 아바타의 원래 입술 픽셀만 쏙 뽑은 코어 마스크(1.2px 팽창 + 0.7px 소프트) —
    주변 피부를 덮지 않고 입술 자리만 정확히 가려 '흰 테두리/스티커' 를 없엔다."""
    B = BASE[g]
    fn = 'female_base.webp' if g == 'f' else 'male_base.webp'
    im = np.array(Image.open(os.path.join(AV, fn)).convert('RGBA')).astype(np.float32)
    H, W = B['h'], B['w']
    rgb = im[:, :, :3]; al = im[:, :, 3]
    lum = rgb.mean(axis=2)
    sk = base_skin_mean(g); l_sk = float(sk.mean()); sk_rg = float(sk[0] - sk[1])
    thr = 0.90 if g == 'f' else 0.86     # 남성은 입꼴이 얇은 선 → 진한 입선만 코어에 담아 피부 덮음 최소화
    m = ((al > 220) & (lum < l_sk * thr) & ((rgb[:, :, 0] - rgb[:, :, 1]) > sk_rg * 0.85))
    yyg, xxg = np.mgrid[0:H, 0:W].astype(np.float32)
    core_rx, core_ry = (13.2, 5.8) if g == 'f' else (9.6, 4.4)
    m = m & (ell_r(xxg, yyg, B['mx'], B['my'], core_rx, core_ry) <= 1.0)   # 볼 홍조·턱 그림자 제외 — 입술 자리만
    m = cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1).astype(np.float32)
    return np.clip(cv2.GaussianBlur(m, (0, 0), 0.6), 0.0, 1.0)


def composite(dst_rgb, dst_a, rgb, a):
    """dst 위에 rgb/a 를 src-over 합성 (dst 는 float32 H×W×3 / H×W)"""
    a3 = a[:, :, None]
    out_a = a + dst_a * (1.0 - a)
    safe = np.maximum(out_a, 1e-4)
    out_rgb = (rgb * a3 + dst_rgb * (dst_a[:, :, None] * (1.0 - a3))) / safe[:, :, None]
    return out_rgb, out_a


def lip_pose(rgb, a):
    """v67 — 입술 레이어의 실제 입술 중심(cx,cy)과 입술선 기울기(도, +면 오른쪽이 아래) 실측"""
    lum = rgb.mean(axis=2)
    red = rgb[:, :, 0] - rgb[:, :, 1]
    m = (a > 0.20) & ((red > 26) | (lum < 150))
    ys, xs = np.nonzero(m)
    if len(xs) < 12:
        return None
    w = np.clip(red[ys, xs] - 10.0, 1.0, None)
    cx = float((xs * w).sum() / w.sum())
    cy = float((ys * w).sum() / w.sum())
    lum_m = np.where(m, lum, 255.0)
    pts = []
    for x in range(int(xs.min()), int(xs.max()) + 1):
        col = lum_m[:, x]
        j = int(np.argmin(col))
        if col[j] < 190:
            pts.append((x, j, 255.0 - float(col[j])))
    ang = 0.0
    if len(pts) >= 8:
        P = np.array(pts, np.float64)
        pw = P[:, 2]
        A = np.vstack([P[:, 0], np.ones(len(P))]).T
        coef, *_ = np.linalg.lstsq(A * pw[:, None], P[:, 1] * pw, rcond=None)
        ang = float(np.degrees(np.arctan(coef[0])))
    return cx, cy, ang, len(xs)


# v67 — 초상화 입술선(가장 어두운 입술 틈) 실측 기울기(도, +면 오른쪽이 아래) — 좁은 창(입 주변 ±40×22px)에서 측정
LIP_SKEW = {
    'f1_cat_chic': 0.23, 'f2_puppy_pure': -0.67, 'f3_juicy_doll': -0.55,
    'f4_girlcrush_smoky': -7.93, 'm1_sharp_cold': -0.10, 'm2_soft_puppy': -0.29,
}


def level_lip(rgb, a, tx, ty, skew):
    """v67 — 입술 스탬프 수평 보정 + 중심 정합.
    · |기울기| > 0.5° 인 스탬프는 입술 무게중심을 축으로 -skew 회전 → 입술선 수평(0°)
    · 회전 후 입술 무게중심을 (tx,ty) 앵커(= 베이스 실측 입술 중심)에 정확히 앉힌다"""
    st = lip_pose(rgb, a)
    if st is None:
        return rgb, a, None
    cur_rgb, cur_a, cur = rgb, a, st
    if abs(skew) > 0.5:
        th = np.radians(skew)
        c, s = np.cos(th), np.sin(th)
        cx_, cy_ = cur[0], cur[1]
        M = np.array([[c, s, cx_ - c * cx_ - s * cy_], [-s, c, cy_ + s * cx_ - c * cy_]], np.float32)
        r2 = cv2.warpAffine(rgb.astype(np.float32), M, (rgb.shape[1], rgb.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
        a2 = np.clip(cv2.warpAffine(a.astype(np.float32), M, (a.shape[1], a.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0), 0.0, 1.0)
        st2 = lip_pose(r2, a2)
        cur_rgb, cur_a, cur = r2, a2, (st2 if st2 is not None else cur)
    dx, dy = tx - cur[0], ty - cur[1]
    M2 = np.array([[1.0, 0.0, dx], [0.0, 1.0, dy]], np.float32)
    out_rgb = cv2.warpAffine(cur_rgb.astype(np.float32), M2, (cur_rgb.shape[1], cur_rgb.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    out_a = np.clip(cv2.warpAffine(cur_a.astype(np.float32), M2, (cur_a.shape[1], cur_a.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0), 0.0, 1.0)
    st3 = lip_pose(out_rgb, out_a)
    info = {'skew': skew, 'before': [round(st[0], 2), round(st[1], 2)], 'after': [round(st3[0], 2), round(st3[1], 2)] if st3 else None}
    return out_rgb, out_a, info


def make_patch(fid, spec):
    g = spec['g']
    B = BASE[g]
    W, H = B['w'], B['h']
    src = np.array(Image.open(os.path.join(AV, 'face_' + fid + '.webp')).convert('RGBA')).astype(np.float32)
    src_rgb = src[:, :, :3]
    sh, sw = src_rgb.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    tgt_skin = base_skin_mean(g)

    exl, eyl = spec['l']
    exr, eyr = spec['r']
    ed_src = ((exr - exl) ** 2 + (eyr - eyl) ** 2) ** 0.5
    emx = (exl + exr) / 2.0
    emy = (eyl + eyr) / 2.0
    s_eye = B['ed'] / ed_src

    # ── 레이어 1: 눈 스탬프 2개 (좌/우 눈동자 중심을 각각 베이스 눈동자에 정확히 앵커) ──
    eye_rgb = np.zeros((H, W, 3), np.float32)
    eye_a = np.zeros((H, W), np.float32)

    def warp_src(scale, ax_src, ax_dst):
        """초상화를 base 캔버스로 축소 워프 — 원본을 scale-보간(GAUSS)으로 미리 부드럽게 해 계단/점 노이즈(속눈썹 알리아싱) 제거"""
        sig = max(0.0, 0.55 / max(scale, 1e-3))
        sm = cv2.GaussianBlur(src_rgb, (0, 0), sig) if sig > 0.05 else src_rgb
        M = np.array([[scale, 0, ax_dst[0] - ax_src[0] * scale], [0, scale, ax_dst[1] - ax_src[1] * scale]], np.float32)
        return cv2.warpAffine(sm, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))

    for (sx, sy), bx in (((exl, eyl), B['lx']), ((exr, eyr), B['rx'])):
        wrgb = warp_src(s_eye, (sx, sy), (bx, B['ey']))
        r_ell = ell_r(xx, yy, bx, B['ey'] + B['eye_dy'], B['eye_rx'], B['eye_ry'])
        a_ell = 1.0 - smoothstep((r_ell - FEATHER) / (1.0 - FEATHER))
        r_core = ell_r(xx, yy, bx, B['ey'] + B['core_dy'], B['core_rx'], B['core_ry'])
        a_core = 1.0 - smoothstep((r_core - 0.82) / 0.18)

        # 초상화 피부 표본(타원 안 밝은 픽셀) → 베이스 피부톤 gain
        sxm, sym = int(round(sx)), int(round(sy))
        rx_s, ry_s = int(B['eye_rx'] / s_eye), int(B['eye_ry'] / s_eye)
        rx_s = min(rx_s, sw // 2); ry_s = min(ry_s, sh // 2)
        crop = src_rgb[max(0, sym - ry_s):sym + ry_s, max(0, sxm - rx_s):sxm + rx_s]
        cl = crop.mean(axis=2)
        cm = (cl > 165) & ((crop[:, :, 0] - crop[:, :, 1]) < 46)
        src_skin = crop[cm].mean(axis=0) if cm.sum() > 30 else crop.reshape(-1, 3).mean(axis=0)
        gain = np.clip(tgt_skin / np.maximum(src_skin, 1.0), 0.70, 1.08)

        lum = wrgb.mean(axis=2)
        l_sk = float(src_skin.mean())
        w_skin = np.clip((lum - l_sk * 0.42) / (l_sk * 0.44), 0.0, 1.0)      # 밝은 피부=1 · 진한 이목구비=0
        rgb_adj = wrgb * (1.0 + (gain[None, None, :] - 1.0) * w_skin[:, :, None])
        # 특징(feature) 마스크: 피부 기준보다 확실히 진한 부분(속눈썹·아이라인·눈동자·눈꺼풀 음영)
        feat = np.clip((l_sk * 0.84 - lum) / (l_sk * 0.32), 0.0, 1.0)
        a = a_ell * np.maximum(a_core, feat)

        eye_rgb, eye_a = composite(eye_rgb, eye_a, rgb_adj, a)

    # ── 레이어 2: 입술 스탬프 1개 (입 중심을 베이스 입 중심에 앵커) ──
    mx_s, my_s = spec['mouth']
    s_lip = s_eye * spec.get('lip_k', 1.0)
    wrgb = warp_src(s_lip, (mx_s, my_s), (B['mx'], B['my']))
    r_ell = ell_r(xx, yy, B['mx'], B['my'], B['lip_rx'], B['lip_ry'])
    a_ell = 1.0 - smoothstep((r_ell - FEATHER) / (1.0 - FEATHER))
    a_core = base_lip_core(g)          # 베이스 원래 입술 픽셀만 덮는 타이트 코어(피부 덮음 최소)

    sxm, sym = int(round(mx_s)), int(round(my_s))
    rx_s, ry_s = int(B['lip_rx'] / s_lip), int(B['lip_ry'] / s_lip)
    crop = src_rgb[max(0, sym - ry_s):sym + ry_s, max(0, sxm - rx_s):sxm + rx_s]
    cl = crop.mean(axis=2)
    cm = (cl > 165) & ((crop[:, :, 0] - crop[:, :, 1]) < 46)
    src_skin = crop[cm].mean(axis=0) if cm.sum() > 30 else crop.reshape(-1, 3).mean(axis=0)
    gain = np.clip(tgt_skin / np.maximum(src_skin, 1.0), 0.70, 1.08)

    lum = wrgb.mean(axis=2)
    r_ch, g_ch = wrgb[:, :, 0], wrgb[:, :, 1]
    l_sk = float(src_skin.mean())
    w_skin = np.clip((lum - l_sk * 0.42) / (l_sk * 0.44), 0.0, 1.0)
    rgb_adj = wrgb * (1.0 + (gain[None, None, :] - 1.0) * w_skin[:, :, None])
    sk_rg = float(src_skin[0] - src_skin[1])
    feat_dark = np.clip((l_sk * 0.84 - lum) / (l_sk * 0.32), 0.0, 1.0)
    feat_red = np.clip(((r_ch - g_ch) - max(sk_rg + 14.0, 42.0)) / 20.0, 0.0, 1.0)   # 립 컬러(레드/코랄/핑크)
    feat = np.maximum(feat_dark, feat_red)
    a_lip = a_ell * np.maximum(a_core, feat)

    # ── 저장 ──
    def save(rgb, a, suffix):
        out = np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255.0]).astype(np.uint8)
        out[out[:, :, 3] == 0] = 0
        dst = os.path.join(AV, 'face_' + suffix + fid + '.webp')
        Image.fromarray(out, 'RGBA').save(dst, 'WEBP', quality=92, method=6)
        ys, xs = np.where(out[:, :, 3] > 8)
        print('%-20s %-26s %dx%d %5.1fKB opaque=%5d bbox=(%d,%d,%d,%d)' % (
            fid, os.path.basename(dst), W, H, os.path.getsize(dst) / 1024.0, int((out[:, :, 3] > 8).sum()),
            int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())))

    lip_rgb, lip_a, lip_info = level_lip(rgb_adj, a_lip, B['mx'], B['my'], LIP_SKEW.get(fid, 0.0))
    print('   %-20s level_lip %s' % (fid, lip_info))
    save(eye_rgb, eye_a, 'patch_')
    save(lip_rgb, lip_a, 'lips_')


if __name__ == '__main__':
    for g in ('f', 'm'):
        print('base skin mean %s:' % g, np.round(base_skin_mean(g), 1))
    only = sys.argv[1:] if False else None
    for fid, spec in SRC.items():
        make_patch(fid, spec)
