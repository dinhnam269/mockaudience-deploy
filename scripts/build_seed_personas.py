import json
from pathlib import Path
from src.agents.meta_agent import enrich_nemotron_row

def main():
    with open("data/nemotron_samples.json", "r", encoding="utf-8") as f:
        rows = json.load(f)[:8]  # Lấy 8 mẫu đa dạng đầu tiên

    personas = []
    for idx, row in enumerate(rows, 1):
        print(f"Đang chuyển mẫu {idx}/{len(rows)}...")
        p = enrich_nemotron_row(row)
        personas.append(p.model_dump())

    Path("data").mkdir(exist_ok=True)
    with open("data/seed_personas.json", "w", encoding="utf-8") as f:
        json.dump(personas, f, ensure_ascii=False, indent=2)

    print("Xong! Đã lưu", len(personas), "nhân vật vào data/seed_personas.json")

if __name__ == "__main__":
    main()