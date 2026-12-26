from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


source = Path("/Users/shuolv/Documents/GitHub/ShuoLv-fp.github.io/tmp/malecns-review/rendered")
destination = Path("/Users/shuolv/Documents/GitHub/ShuoLv-fp.github.io/tmp/malecns-review/contact_sheets")
destination.mkdir(parents=True, exist_ok=True)

pages = sorted(source.glob("page-*.png"), key=lambda p: int(p.stem.split("-")[-1]))
thumb_size = (520, 680)
label_height = 34
cols, rows = 3, 3
font = ImageFont.load_default(size=20)

for sheet_index in range(0, len(pages), cols * rows):
    batch = pages[sheet_index : sheet_index + cols * rows]
    canvas = Image.new("RGB", (cols * thumb_size[0], rows * (thumb_size[1] + label_height)), "#d8d8d8")
    draw = ImageDraw.Draw(canvas)
    for index, page_path in enumerate(batch):
        page_no = int(page_path.stem.split("-")[-1])
        image = Image.open(page_path).convert("RGB")
        image.thumbnail(thumb_size)
        col = index % cols
        row = index // cols
        x = col * thumb_size[0] + (thumb_size[0] - image.width) // 2
        y = row * (thumb_size[1] + label_height) + label_height
        canvas.paste(image, (x, y))
        draw.text((col * thumb_size[0] + 8, row * (thumb_size[1] + label_height) + 7), f"Page {page_no}", fill="black", font=font)
    first_page = int(batch[0].stem.split("-")[-1])
    last_page = int(batch[-1].stem.split("-")[-1])
    canvas.save(destination / f"pages-{first_page:02d}-{last_page:02d}.jpg", quality=88)

print(f"created {len(list(destination.glob('*.jpg')))} sheets")
