#!/usr/bin/env python3
"""
Utilitário robusto de mesclagem (Merge) para seen_jobs.json e pipeline_metrics.json.
Resolve automaticamente conflitos de concorrência em ambientes distribuídos e CI/CD (GitHub Actions).
"""

import json
import sys
from pathlib import Path

def merge_seen_jobs(file_a_path: Path, file_b_path: Path) -> list:
    """Mescla duas listas de seen_jobs deduplicando por ID ou link."""
    jobs_map = {}
    
    for path in [file_a_path, file_b_path]:
        if path.exists():
            try:
                with open(path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        for job in data:
                            key = str(job.get("id") or job.get("link") or "").strip().lower()
                            if not key:
                                key = str(job)
                            # Se já existe, mantém o mais recentemente processado ou com avaliação válida
                            if key in jobs_map:
                                existing = jobs_map[key]
                                ex_score = existing.get("score", 0)
                                new_score = job.get("score", 0)
                                if new_score > ex_score or job.get("data_processado", "") > existing.get("data_processado", ""):
                                    jobs_map[key] = job
                            else:
                                jobs_map[key] = job
            except Exception as e:
                print(f"[AVISO] Erro ao ler {path}: {e}", file=sys.stderr)
                
    # Retorna ordenado por data_processado decrescente (mais recentes primeiro)
    merged = list(jobs_map.values())
    merged.sort(key=lambda x: x.get("data_processado", ""), reverse=True)
    return merged

def merge_metrics(file_a_path: Path, file_b_path: Path) -> dict:
    """Mescla dois arquivos pipeline_metrics.json combinando o histórico de runs."""
    all_runs = {}
    
    for path in [file_a_path, file_b_path]:
        if path.exists():
            try:
                with open(path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    runs = data.get("runs", [])
                    for run in runs:
                        run_id = run.get("run_id")
                        if run_id:
                            all_runs[run_id] = run
            except Exception as e:
                print(f"[AVISO] Erro ao ler métricas {path}: {e}", file=sys.stderr)
                
    runs_list = list(all_runs.values())
    runs_list.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
    
    total_runs = len(runs_list)
    total_raw = sum(r.get("metrics", {}).get("raw_scraped", 0) for r in runs_list)
    total_unseen = sum(r.get("metrics", {}).get("unseen", 0) for r in runs_list)
    total_filtered = sum(r.get("metrics", {}).get("pre_filtered_out", 0) for r in runs_list)
    total_eval = sum(r.get("metrics", {}).get("ai_evaluated", 0) for r in runs_list)
    total_appr = sum(r.get("metrics", {}).get("ai_approved", 0) for r in runs_list)
    total_alerts = sum(r.get("metrics", {}).get("telegram_alerts_sent", 0) for r in runs_list)
    
    avg_time = round(sum(r.get("execution_time_seconds", 0) for r in runs_list) / max(total_runs, 1), 1)
    overall_appr_pct = round((total_appr / max(total_eval, 1)) * 100, 1)
    
    last_timestamp = runs_list[0].get("timestamp", "") if runs_list else ""
    
    return {
        "summary": {
            "total_runs": total_runs,
            "last_run_timestamp": last_timestamp,
            "total_raw_scraped": total_raw,
            "total_unseen_detected": total_unseen,
            "total_pre_filtered_out": total_filtered,
            "total_ai_evaluated": total_eval,
            "total_ai_approved": total_appr,
            "total_telegram_alerts": total_alerts,
            "avg_execution_time_seconds": avg_time,
            "overall_approval_rate_percent": overall_appr_pct
        },
        "runs": runs_list
    }

if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    seen_path = root / "seen_jobs.json"
    metrics_path = root / "pipeline_metrics.json"
    
    print("[INFO] Executando mesclagem inteligente de estado...")
    
    # Se chamado como git merge driver (%O %A %B) ou fusão padrão
    if len(sys.argv) >= 4:
        local_path = Path(sys.argv[2])   # %A (local)
        remote_path = Path(sys.argv[3])  # %B (remoto)
        
        merged_jobs = merge_seen_jobs(local_path, remote_path)
        with open(local_path, "w", encoding="utf-8") as f:
            json.dump(merged_jobs, f, ensure_ascii=False, indent=2)
        sys.exit(0)
    else:
        # Execução padrão de verificação
        print("[INFO] Módulos de merge prontos.")
