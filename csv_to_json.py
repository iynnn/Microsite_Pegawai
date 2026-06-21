#!/usr/bin/env python3
import os
import csv
import json
from datetime import datetime

def cast_val(val):
    if val is None:
        return None
    val = val.strip()
    if val == "":
        return ""
    
    # Try integer
    try:
        return int(val)
    except ValueError:
        pass
    
    # Try float
    try:
        return float(val)
    except ValueError:
        pass
        
    return val

def convert_csv_to_json(csv_path, json_path, is_sls, email_to_name, email_to_pml, sls_to_info):
    if not os.path.exists(csv_path):
        print(f"Error: CSV file not found at {csv_path}")
        return None
    
    records = []
    with open(csv_path, mode='r', encoding='utf-8-sig') as f:
        # Use delimiter=';' as standard for these files
        reader = csv.DictReader(f, delimiter=';')
        for row in reader:
            parsed_row = {}
            for col, val in row.items():
                if col is not None:
                    parsed_row[col.strip()] = cast_val(val)
            
            # Merge officer real name and PML name
            username = parsed_row.get("username")
            if username:
                username_lower = username.strip().lower()
                parsed_row["real_name"] = email_to_name.get(username_lower, username)
                parsed_row["pml_name"] = email_to_pml.get(username_lower, "")
            else:
                parsed_row["real_name"] = ""
                parsed_row["pml_name"] = ""
                
            # Merge SLS info
            if is_sls:
                region_code = parsed_row.get("regionCode")
                if region_code:
                    info = sls_to_info.get(region_code, {})
                    parsed_row["nmsls"] = info.get("nmsls", "")
                    parsed_row["nmdesa"] = info.get("nmdesa", "")
                    parsed_row["nmkec"] = info.get("nmkec", "")
                    parsed_row["nmkab"] = info.get("nmkab", "")
                else:
                    parsed_row["nmsls"] = ""
                    parsed_row["nmdesa"] = ""
                    parsed_row["nmkec"] = ""
                    parsed_row["nmkab"] = ""
                    
            records.append(parsed_row)
            
    # Ensure parent directory exists
    os.makedirs(os.path.dirname(json_path), exist_ok=True)
    
    with open(json_path, mode='w', encoding='utf-8') as f:
        json.dump(records, f, indent=4, ensure_ascii=False)
    
    print(f"Successfully converted:\n  Source: {csv_path}\n  Output: {json_path}\n  Records: {len(records)}\n")
    return records

def main():
    # Base directories relative to script location
    script_dir = os.path.dirname(os.path.abspath(__file__))
    csv_dir = os.path.join(script_dir, "data", "csv")
    json_dir = os.path.join(script_dir, "data", "json")
    
    # Load alokasi_petugas.json mapping if exists
    email_to_name = {}
    email_to_pml = {}
    sls_to_info = {}
    alokasi_path = os.path.join(json_dir, "alokasi_petugas.json")
    
    if os.path.exists(alokasi_path):
        print(f"Loading allocation mapping from {alokasi_path}...")
        try:
            with open(alokasi_path, 'r', encoding='utf-8') as f:
                alokasi_data = json.load(f)
            for item in alokasi_data:
                pencacah = item.get("PENCACAH")
                ppl = item.get("PPL")
                pml = item.get("PML")
                
                if pencacah:
                    email_lower = pencacah.strip().lower()
                    if ppl:
                        email_to_name[email_lower] = ppl.strip()
                    if pml:
                        email_to_pml[email_lower] = pml.strip()
                
                id_subsls = item.get("id_subsls")
                if id_subsls:
                    sls_to_info[id_subsls] = {
                        "nmsls": item.get("nmsls", ""),
                        "nmdesa": item.get("nmdesa", ""),
                        "nmkec": item.get("nmkec", ""),
                        "nmkab": item.get("nmkab", "")
                    }
            print(f"Loaded {len(email_to_name)} officer name mappings, {len(email_to_pml)} PML mappings, and {len(sls_to_info)} SLS mappings.\n")
        except Exception as e:
            print(f"Warning: Failed to load allocation mappings: {e}\n")
    else:
        print(f"Warning: Allocation mapping file not found at {alokasi_path}. Skipping merge.\n")
        
    # Generate current timestamp format: YYYYMMDD_HH.MM
    timestamp = datetime.now().strftime("%Y%m%d_%H.%M")
    
    # Define tasks
    tasks = [
        {
            "csv": os.path.join(csv_dir, "petugas-Table 1.csv"),
            "json": os.path.join(json_dir, f"{timestamp}_petugas.json"),
            "is_sls": False
        },
        {
            "csv": os.path.join(csv_dir, "sls-Table 1.csv"),
            "json": os.path.join(json_dir, f"{timestamp}_sls.json"),
            "is_sls": True
        }
    ]
    
    print(f"--- Starting CSV to JSON conversion (Timestamp: {timestamp}) ---")
    
    petugas_records = convert_csv_to_json(tasks[0]["csv"], tasks[0]["json"], tasks[0]["is_sls"], email_to_name, email_to_pml, sls_to_info)
    sls_records = convert_csv_to_json(tasks[1]["csv"], tasks[1]["json"], tasks[1]["is_sls"], email_to_name, email_to_pml, sls_to_info)
    
    if petugas_records is not None and sls_records is not None:
        js_path = os.path.join(json_dir, "latest_data.js")
        
        # Construct Indonesian localized date/time representation manually
        now = datetime.now()
        months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
        formatted_ts = f"{now.day} {months[now.month-1]} {now.year}, {now.strftime('%H:%M:%S')}"
        
        with open(js_path, mode='w', encoding='utf-8') as f:
            f.write(f"window.PETUGAS_DATA = {json.dumps(petugas_records, indent=4, ensure_ascii=False)};\n")
            f.write(f"window.SLS_DATA = {json.dumps(sls_records, indent=4, ensure_ascii=False)};\n")
            f.write(f"window.DATA_TIMESTAMP = '{formatted_ts}';\n")
        print(f"Successfully generated JS data file for local dashboard at:\n  {js_path}\n")
        print("Finished conversion successfully.")
    else:
        print("Finished conversion with errors.")

if __name__ == "__main__":
    main()
