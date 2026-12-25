"""美术样张正式化处理：去水印、裁切到规范尺寸、输出到正式资源目录。

用法：python scripts/normalize_assets.py
输入：assets/samples/ 下已过评审的样张
输出：assets/images/{bg,char,obj}/ 下的正式资源

规则（docs/02_design/02 视觉规范 + 04 资源流程）：
- 背景：顶部对齐裁为 16:9 后缩放至 1920x1080（同时裁掉右下角水印区）
- 立绘/物品：必须为真透明 RGBA。ImageGen 的 transparent 参数不可靠，
  透明图一律先经 AI matting 抠图（buddy-image-processing），本脚本只校验、不伪造透明。
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = ROOT / "assets" / "samples"
IMAGES = ROOT / "assets" / "images"

BG_SIZE = (1920, 1080)


def process_background(src: Path, dst: Path) -> None:
    img = Image.open(src).convert("RGB")
    w, h = img.size
    target_h = round(w * 9 / 16)
    if target_h > h:
        raise ValueError(f"{src.name} 高度不足以裁切为 16:9：{w}x{h}")
    cropped = img.crop((0, 0, w, target_h))
    resized = cropped.resize(BG_SIZE, Image.Resampling.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    resized.save(dst, format="PNG")
    print(f"[bg] {src.name} -> {dst.relative_to(ROOT)} {resized.size}")


def process_transparent(src: Path, dst: Path) -> None:
    img = Image.open(src)
    if img.mode != "RGBA":
        raise ValueError(
            f"{src.name} 不是 RGBA 透明图（实际 {img.mode}），"
            "请先执行 AI matting 抠图，再运行本脚本"
        )
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, format="PNG")
    print(f"[png] {src.name} -> {dst.relative_to(ROOT)} {img.size}")


def main() -> None:
    process_background(SAMPLES / "bg_office_night.png", IMAGES / "bg" / "bg_office_night.png")
    process_background(
        SAMPLES / "bg_office_night_mind.png",
        IMAGES / "bg" / "bg_office_night_mind.png",
    )
    process_transparent(
        SAMPLES / "char_aqing_default.png",
        IMAGES / "char" / "char_aqing_default.png",
    )
    process_transparent(
        SAMPLES / "obj_umbrella_broken.png",
        IMAGES / "obj" / "obj_umbrella_broken.png",
    )


if __name__ == "__main__":
    main()
