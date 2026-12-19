"""Delete everything recorded before realtime scoring: sessions, rounds, target
models and their media. Accounts are kept.

    python scripts/wipe_legacy_data.py           # shows what would be deleted
    python scripts/wipe_legacy_data.py --yes     # deletes it

In the cluster:
    kubectl -n archery-tracker exec deploy/backend -- python scripts/wipe_legacy_data.py --yes
"""
import sys

import config
from project import storage
from project.db import init_db

COLLECTIONS = ("sessions", "rounds", "models")
PREFIXES = ("rounds/", "models/")


def main(confirm):
    cfg = {name: getattr(config.Config, name) for name in dir(config.Config) if name.isupper()}
    db = init_db(cfg["MONGO_URI"], cfg["MONGO_DB_NAME"])
    storage.init_storage(cfg)
    for name in COLLECTIONS:
        print(f"{name}: {db[name].count_documents({})} documents")
    if not confirm:
        print("Nothing deleted. Run again with --yes to delete these collections and the", ", ".join(PREFIXES), "media.")
        return
    for name in COLLECTIONS:
        db[name].drop()
    for prefix in PREFIXES:
        storage.delete_prefix(prefix)
    init_db(cfg["MONGO_URI"], cfg["MONGO_DB_NAME"])  # recreate indexes
    print("Deleted.")


if __name__ == "__main__":
    main("--yes" in sys.argv[1:])
