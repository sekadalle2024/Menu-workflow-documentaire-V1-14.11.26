# Modèle d'Email Standard — Relance des Recommandations Échues

Ce modèle standard est généré automatiquement par le nœud **`Code · Validation & Modèle Mail Standard`** du workflow n8n (`workflow_n8n_suivi_recos_relance.json`), et pré-rempli lors de l'envoi manuel depuis la **Table des recos échues**.

---

## 1. Paramètres d'en-tête Gmail

- **Expéditeur (`From`)** : `"Audit Interne · E-audit Pro" <ohada.finance@gmail.com>`
- **Destinataire (`To`)** : `{{emailAudite}}` (Responsable / Audité en charge)
- **Copie (`Cc`)** : `{{emailAuditeur}}` (Auditeur vérificateur)
- **Objet (`Subject`)** :
  - *Cas unitaire (1 recommandation)* :
    `[RELANCE AUDIT INTERNE] Recommandation échue {{refRecos}} — {{daysOverdue}} jour(s) de retard ({{evaluationRisque}})`
  - *Cas groupé (plusieurs recommandations d'un même audité)* :
    `[RELANCE AUDIT INTERNE] {{recoCount}} recommandations échues au {{referenceDate}} ({{refs}}) — Retard max {{maxDays}} j`

---

## 2. Corps texte standard (Version Markdown / Texte brut)

```text
Objet : [RELANCE AUDIT INTERNE] Recommandation(s) échue(s) au {{referenceDate}} ({{refs}})

Bonjour {{responsable}},

Dans le cadre du suivi périodique des recommandations d'audit interne arrêté à la date du {{referenceDate}}, nous constatons que la/les recommandation(s) suivante(s) dont vous assurez le pilotage présente(nt) une échéance dépassée à ce jour :

- Référence : {{refRecos}}
- Intitulé : {{intituleRecos}}
- Mission : {{mission}}
- Échéance retenue : {{effectiveDeadline}} (Délai initial : {{delai}} · Report : {{reportDelai}})
- Retard constaté : +{{daysOverdue}} jour(s)
- Criticité : {{evaluationRisque}}
- Plan d'action attendu : {{planAction}}
- Pièces justificatives requises : {{document}}

Nous vous prions de bien vouloir nous transmettre, sous 48 heures ouvrées, l'état d'avancement actualisé accompagné des pièces justificatives attendues ou, à défaut, un plan de rattrapage daté et validé.

Cordialement,
Direction de l'Audit Interne
ohada.finance@gmail.com
```

---

## 3. Corps HTML standard (envoyé par Gmail API)

Le nœud Code transforme dynamiquement les variables en un tableau HTML responsive avec mise en évidence de la **criticité** (Critique en rouge, Majeur en ambre, Modéré en bleu) et du **retard en jours (`+XX j`)**.

### Variables disponibles pour personnalisation depuis l'interface :
- `{{refRecos}}` : Référence(s) de la/des recommandation(s)
- `{{daysOverdue}}` : Nombre de jours de retard par rapport à la date du jour
- `{{referenceDate}}` : Date de référence (date du jour au format `JJ/MM/AAAA`)
- `{{responsable}}` : Nom du responsable / audité
