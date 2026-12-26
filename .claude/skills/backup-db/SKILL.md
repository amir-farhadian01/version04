---
name: backup-db
description: Back up the local Neighborly databases and prove that the file can be read. Use before a migration or cleanup, or when Amir says "بکاپ بگیر".
---
1. Find the running version 5 Postgres containers with `docker ps`. There are two: main and media.
2. `mkdir -p ~/neighborly-backups`. For each container, use the container's own settings, so no password is read or printed:
   `docker exec <container> sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > ~/neighborly-backups/<date>-<name>.dump`
3. Prove each file: it is not empty, and `docker exec -i <container> pg_restore --list < <file>` lists the tables.
4. Backups stay outside the repository and never go to GitHub. Uploaded files are not included; say so.
5. Restoring over a database, or deleting old backups, needs Amir's OK.
