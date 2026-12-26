from pathlib import Path

from pypdf import PdfReader


pdf_path = Path("/Users/shuolv/Documents/GitHub/ShuoLv-fp.github.io/tmp/malecns-review/rendered/MaleCNS_Makale_TR_v8.pdf")
output_path = Path("/Users/shuolv/Documents/GitHub/ShuoLv-fp.github.io/tmp/malecns-review/extracted/manuscript_pages.txt")

reader = PdfReader(pdf_path)
parts = []
for page_number, page in enumerate(reader.pages, start=1):
    parts.append(f"\n===== PAGE {page_number} =====\n")
    parts.append(page.extract_text(extraction_mode="layout") or "")

output_path.write_text("\n".join(parts), encoding="utf-8")
print(f"pages={len(reader.pages)} output={output_path}")
