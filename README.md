# S3 Drive

Petite interface web pour gérer un bucket Amazon S3 comme un drive.
Projet réalisé dans le cadre du cours AWS (Ynov Lille).

## Fonctionnalités

- Liste les buckets accessibles par le compte
- Liste les objets d'un bucket avec type, taille, date de modification
- Upload (multi-fichiers)
- Téléchargement
- Suppression
- Saisie des credentials AWS dans l'UI (stockés en `localStorage`, jamais commités)

## Utilisation

Pas de build. Il faut juste servir les fichiers en HTTP (les modules ES ne marchent pas avec `file://`).

```bash
# au choix
python3 -m http.server 8000
# ou
npx serve .
```

Ensuite ouvrir `http://localhost:8000` et entrer ses identifiants AWS au premier lancement.

## CORS

Le bucket doit autoriser les requêtes du navigateur. Config CORS minimale à coller dans S3 → Autorisations → CORS :

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": ["ETag"]
  }
]
```

En prod on restreindrait `AllowedOrigins` au domaine de l'app.

## Permissions IAM minimales

L'utilisateur IAM doit pouvoir au moins :

- `s3:ListAllMyBuckets`
- `s3:ListBucket`
- `s3:GetObject`
- `s3:PutObject`
- `s3:DeleteObject`

## Stack

- HTML / CSS (Tailwind via CDN) / JS vanilla
- AWS SDK v3 pour JS, importé en ESM via la distrib browser-ready sur jsDelivr
- Aucun backend

## Sécurité

Les credentials AWS vivent **uniquement** dans `localStorage` côté navigateur. Pour un usage réel, on passerait par Cognito ou STS pour des creds temporaires plutôt que des clés long-terme côté front.
