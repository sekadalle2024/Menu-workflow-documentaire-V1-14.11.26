# Architecture & Configuration — Workflow n8n Relance des Recommandations Échues

## 1. Vue d'ensemble du workflow (`workflow_n8n_suivi_recos_relance.json`)

Le workflow est conçu pour supporter **deux modes de déclenchement** vers un pipeline unique d'envoi Gmail (`ohada.finance@gmail.com`) :

1. **Méthode manuelle (Active par défaut)** :
   - Déclenchement par **Webhook POST** : `/webhook/suivi-recos-relance` (ex. `https://hkj0631c.rpcl.app/webhook/suivi-recos-relance`).
   - Appelé depuis l'application **E-audit Pro** via le proxy serveur `/api/suivi-recos/n8n-relance`, directement depuis l'état **Table des recos échues (à date)**.
2. **Méthode automatique (Pré-câblée, désactivée pour le moment)** :
   - Nœud **`Planificateur Auto (Désactivé · Futur)`** (`Schedule Trigger` du lundi au vendredi à 08h00).
   - Pour passer ultérieurement en mode automatique, il suffira d'ajouter un nœud `HTTP Request` avant `Code · Validation & Modèle Mail Standard` pour charger les recos échues et d'activer le trigger.

---

## 2. Pipeline des nœuds n8n

| Étape | Nœud n8n | Rôle technique |
| --- | --- | --- |
| 1 | `Webhook · Relance Recos Échues (Manuel)` | Reçoit le JSON des recommandations échues sélectionnées ou un tableau HTML brut (`htmlTable`). |
| 2 | `Code · Validation & Modèle Mail Standard` | Valide les adresses email via RegExp (`/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i`), extrait d'éventuelles tables HTML via RegExp (`<tr>` / `<td>`), regroupe ou sépare les envois par audité, applique le modèle d'email standard et encode le message MIME RFC 2822 UTF-8 en `base64url` (`gmailRawBase64Url`). |
| 3 | `IF · Email valide & Envoi réel` | Vérifie `canSend === true` (`emailValid && !dryRun`). En mode simulation (`dryRun: true`), contourne l'appel Gmail et retourne l'aperçu prêt à l'envoi. |
| 4 | `HTTP Request · Gmail Send (ohada.finance@gmail.com)` | Appelle `POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send` avec `{ "raw": "..." }` via le credential **Google OAuth2 API**. |
| 5 | `Code · Agrégation Bilan d'Envoi` | Consolide le bilan (`sentCount`, `simulatedCount`, `skippedCount`, `errorCount`, `results`). |
| 6 | `Respond to Webhook` | Renvoie la réponse HTTP 200 JSON à l'application E-audit Pro. |

---

## 3. Configuration du Credential Google OAuth2 dans n8n (pour `ohada.finance@gmail.com`)

> ⚠️ **Important** : Ne stockez jamais votre `Client Secret` dans les fichiers sources Git. Configurez-le uniquement dans l'interface sécurisée **Credentials** de n8n.

### A. Paramètres du Credential `OAuth2 API` dans n8n
- **Grant Type** : `Authorization Code`
- **Authorization URL** : `https://accounts.google.com/o/oauth2/v2/auth`
- **Access Token URL** : `https://oauth2.googleapis.com/token`
- **Client ID** : votre Client ID OAuth 2.0 Google Cloud Console
- **Client Secret** : votre Client Secret OAuth 2.0 Google Cloud Console
- **Scope** :
  ```text
  https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/drive
  ```
  *(Note : `https://www.googleapis.com/auth/gmail.send` est indispensable pour autoriser l'envoi d'emails via l'API Gmail depuis `ohada.finance@gmail.com`.)*
- **Auth URI Query Parameters** : `access_type=offline&prompt=consent`
- **Authentication** : `Body`

### B. Google Cloud Console (APIs & Redirect URI)
1. Activez l'**API Gmail** (`Gmail API`) dans **APIs & Services > Bibliothèque** sur votre projet Google Cloud.
2. Vérifiez que l'URI de redirection autorisé dans votre Client ID OAuth 2.0 contient exactement :
   ```text
   https://hkj0631c.rpcl.app/rest/oauth2-credential/callback
   ```
3. Si l'écran de consentement OAuth est en mode **Testing**, ajoutez `ohada.finance@gmail.com` dans **Utilisateurs tests (Test users)**.
4. Dans n8n, cliquez sur **Sign in with Google** avec le compte **`ohada.finance@gmail.com`** jusqu'à obtenir `Connection tested successfully`.
5. Dans le nœud **`HTTP Request · Gmail Send (ohada.finance@gmail.com)`**, rattachez ce credential sous `Generic Credential Type > OAuth2 API`.

---

## 4. Contrat JSON du Webhook (`POST /webhook/suivi-recos-relance`)

```json
{
  "mode": "manual",
  "dryRun": false,
  "groupByRecipient": true,
  "senderEmail": "ohada.finance@gmail.com",
  "senderName": "Audit Interne · E-audit Pro",
  "referenceDate": "28/11/2026",
  "customSubject": "",
  "customIntro": "",
  "customClosing": "",
  "items": [
    {
      "no": 3,
      "refRecos": "Recos-TRE-03-2025",
      "intituleRecos": "Comptabilisation systématique des excédents de caisse",
      "mission": "Audit Cycle Trésorerie, Caisse & Banques",
      "direction": "Direction Financière et Comptable",
      "processus": "Comptabilisation des écarts de caisse",
      "responsable": "Chef Comptable",
      "emailAudite": "chef.comptable@afb-ci.com",
      "emailAuditeur": "auditeur1@afb-ci.com",
      "delai": "30/05/2025",
      "reportDelai": "Néant",
      "effectiveDeadline": "30/05/2025",
      "daysOverdue": 547,
      "evaluationRisque": "Modéré",
      "statut": "En attente",
      "planAction": "Configurer un schéma d'imputation automatique des écarts de caisse dans Sage 100.",
      "document": "Brouillard de caisse / GL 571"
    }
  ]
}
```
