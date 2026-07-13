import pandas as pd
import json
import re
import os

def parse_sobat(value):
    if not value or pd.isna(value):
        return "", None
    val_str = str(value).strip()
    # Match pattern: Name (ID) or Name ( ID )
    match = re.match(r"^(.*?)\s*\((\d+)\)\s*$", val_str)
    if match:
        name = match.group(1).strip()
        try:
            sobat_id = int(match.group(2))
        except ValueError:
            sobat_id = match.group(2)
        return name, sobat_id
    return val_str, None

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(script_dir, "csv", "20260715-Alokasi Petugas SE 2026.csv")
    
    print(f"Reading CSV from: {csv_path}")
    # Read semicolon separated CSV
    df = pd.read_csv(csv_path, sep=';')
    
    # Strip whitespace from column names
    df.columns = [c.strip() for c in df.columns]
    
    # Drop any columns that are empty or Unnamed
    df = df.loc[:, ~df.columns.str.startswith('Unnamed')]
    
    records = []
    for _, row in df.iterrows():
        # Check if the row has valid data
        id_subsls_val = row.get("id_subsls")
        if pd.isna(id_subsls_val) or str(id_subsls_val).strip() == "":
            continue
            
        pml_sobat = row.get("PML (ID Sobat)", "")
        ppl_sobat = row.get("PPL (ID Sobat)", "")
        
        pml_name, pml_id = parse_sobat(pml_sobat)
        ppl_name, ppl_id = parse_sobat(ppl_sobat)
        
        record = {
            "kdprov": int(row["kdprov"]) if not pd.isna(row["kdprov"]) else 0,
            "kdkab": int(row["kdkab"]) if not pd.isna(row["kdkab"]) else 0,
            "kdkec": int(row["kdkec"]) if not pd.isna(row["kdkec"]) else 0,
            "kddesa": int(row["kddesa"]) if not pd.isna(row["kddesa"]) else 0,
            "kdsls": int(row["kdsls"]) if not pd.isna(row["kdsls"]) else 0,
            "kdsubsls": int(row["kdsubsls"]) if not pd.isna(row["kdsubsls"]) else 0,
            "id_subsls": int(row["id_subsls"]) if not pd.isna(row["id_subsls"]) else 0,
            "nmprov": str(row["nmprov"]).strip() if not pd.isna(row["nmprov"]) else "",
            "nmkab": str(row["nmkab"]).strip() if not pd.isna(row["nmkab"]) else "",
            "nmkec": str(row["nmkec"]).strip() if not pd.isna(row["nmkec"]) else "",
            "nmdesa": str(row["nmdesa"]).strip() if not pd.isna(row["nmdesa"]) else "",
            "nmsls": str(row["nmsls"]).strip() if not pd.isna(row["nmsls"]) else "",
            "nmsubsls": str(row["nmsubsls"]).strip() if not pd.isna(row["nmsubsls"]) else "",
            "PENGAWAS": str(row["PENGAWAS"]).strip() if not pd.isna(row["PENGAWAS"]) else "",
            "PENCACAH": str(row["PENCACAH"]).strip() if not pd.isna(row["PENCACAH"]) else "",
            "PML": pml_name,
            "PPL": ppl_name,
            "ID PML": pml_id,
            "ID PPL": ppl_id,
            "PML (ID Sobat)": str(pml_sobat).strip() if not pd.isna(pml_sobat) else "",
            "PPL (ID Sobat)": str(ppl_sobat).strip() if not pd.isna(ppl_sobat) else "",
            "No HP PML": str(row["No HP PML"]).strip() if not pd.isna(row["No HP PML"]) else "",
            "No HP PPL": str(row["No HP PPL"]).strip() if not pd.isna(row["No HP PPL"]) else ""
        }
        records.append(record)
        
    print(f"Parsed {len(records)} records from CSV.")
    
    # Save to data/json/alokasi_petugas.json
    out_json_path1 = os.path.join(script_dir, "json", "alokasi_petugas.json")
    with open(out_json_path1, 'w', encoding='utf-8') as f:
        json.dump(records, f, indent=4, ensure_ascii=False)
    print(f"Saved JSON to: {out_json_path1}")
    
    # Save to api/alokasi_petugas.json
    out_json_path2 = os.path.join(os.path.dirname(script_dir), "api", "alokasi_petugas.json")
    with open(out_json_path2, 'w', encoding='utf-8') as f:
        json.dump(records, f, indent=4, ensure_ascii=False)
    print(f"Saved JSON to: {out_json_path2}")

if __name__ == "__main__":
    main()
