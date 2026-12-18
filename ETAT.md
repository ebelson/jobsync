# État — JobSync (fork d'Emeric)

Fork de [Gsync/jobsync](https://github.com/Gsync/jobsync) (MIT) : [ebelson/jobsync](https://github.com/ebelson/jobsync), public comme tout fork d'un dépôt public. Évaluation et décisions : fiche `etats/veille/jobsync.md` du carnet.

Mis à jour le 2026-12-18.

## Branches

- `emeric` : ce qui tourne chez Emeric. Amont `main` (v1.2.2) + nos fonctions, reprises par cherry-pick. Seule branche déployée.
- `feat/filtre-international` et `feat/anthropic-provider` : les mêmes fonctions, partant de `upstream/dev`, prêtes pour des PR vers l'amont (l'amont n'accepte que des PR vers `dev`).
- Ne jamais pousser chez Gsync. Une PR vers l'amont seulement avec l'accord d'Emeric sur le texte.

## Fait

- **Filtre Région (maison / international)** : pays (ISO) sur chaque lieu, déduit du nom (« Montréal, Canada » → CA ; une ville seule reste sans pays, donc « maison »), ou passé par le champ `country` de l'API v1 et des outils MCP `add_job` / `update_job`. Réglage Paramètres > Region (pays de résidence, remplit les lieux existants), facette « Region » dans le filtre de la liste, gardée dans l'adresse (`?region=abroad` = onglet International en favori).
- **Fournisseur Anthropic** (clé d'API Claude), via `@ai-sdk/anthropic` ; liste des modèles et vérification de la clé par `/v1/models`.
- Tests : suite complète au même niveau que l'amont (seuls échouent des tests qui échouent aussi sur l'amont sous Windows : `AgentChatInput`, `DataSettings`, et sur `dev` `GetJobDetailsResult`, `authSecretDefault`). Vérifié dans un navigateur sur une instance jetable : réglage, trois offres ajoutées par l'API, filtre maison et international corrects, Anthropic dans la liste des fournisseurs. Pas d'appel Claude réel (pas de clé).
- **Sign in with ChatGPT** (fournisseur `chatgpt`, « ChatGPT (your plan) ») : utilise le forfait ChatGPT d'Emeric au lieu d'une clé. Paramètres > API Keys > carte « ChatGPT (your plan) » > « Sign in with ChatGPT » ; OpenAI renvoie le navigateur vers `http://127.0.0.1:1455/auth/callback?...`, page qui ne charge pas (c'est voulu) : recopier cette adresse dans la carte, dans les 10 minutes. Enregistrement dynamique du client (PKCE, state, nonce, jeton d'identité vérifié par les clés publiques d'OpenAI), jetons chiffrés dans la table des clés, renouvelés avant expiration (1 h ; jeton de renouvellement 30 jours, tourné à chaque usage), révoqués à la déconnexion. Les appels passent par la Responses API, adaptés aux règles du forfait (`store: false`, flux, pas de `temperature`, consignes système en `developer`, outils regroupés dans un espace de noms). Code : `src/lib/ai/chatgpt/`. Tests unitaires (21) ; écran et adresse d'autorisation vérifiés sur une instance jetable. Compte d'Emeric connecté le 2026-12-18 (connexion enregistrée, aucune erreur ensuite) ; premier usage réel à suivre. Points à surveiller au premier essai : l'agent avec outils sur plusieurs tours (espace de noms), le renouvellement du jeton au bout d'une heure, les limites du forfait (message « chatgpt_plan_error »).
- **Interface en français** (branche `feat/i18n-fr`, fusionnée) : next-intl, textes dans `messages/en.json` et `messages/fr.json` (environ 1 650 textes, tout sauf les pages développeur), langue du navigateur par défaut, choix dans Réglages > Apparence > Langue (cookie `locale`). Libellés fixes (statuts, étapes, menu, types de contrat) traduits par le dictionnaire `Labels` et le composant `TL`. Dates date-fns dans la langue choisie. Les tests restent en anglais grâce à `tests/mocks/next-intl.ts`. Script `scripts/i18n/extract.mjs` (`--expr` pour les textes dans les conditions) pour extraire les nouveaux textes après une mise à jour de l'amont, puis traduire les clés manquantes de `fr.json` (le test `tests/unit/i18n` vérifie clés et variables). Reste en anglais : les modèles PDF du CV (titre « Summary »), les messages renvoyés par le serveur, les nombres de la page Consommation IA.
- Déployé sur le VPS le 2026-12-18 : image `jobsync-emeric:22778e94` (avant : `43d8e159`) construite sur le VPS depuis `/opt/jobsync/src` (clone de la branche `emeric`). Retour arrière : `compose.yml.bak-avant-fork` (image amont `ghcr.io/gsync/jobsync:1.2.2`), puis `docker compose up -d app`.

## Mettre à jour

1. `git fetch upstream`, rebaser ou recréer `emeric` sur la nouvelle version amont, relancer `npx vitest run`.
2. Sur le VPS : `cd /opt/jobsync/src && git fetch && git checkout -f origin/emeric && docker build -t jobsync-emeric:$(git rev-parse --short=8 HEAD) .`, sauvegarde (`systemctl start jobsync-sauvegarde.service`), changer l'image dans `/opt/jobsync/compose.yml`, `docker compose up -d app`.

## À faire (feuille de route)

1. **Connexion par abonnement plutôt que par clé.**
   - OpenAI : fait (voir plus haut), reste l'essai avec le compte d'Emeric. Doc : https://developers.openai.com/siwc
   - Anthropic : interdit. Les conditions grand public d'Anthropic réservent la connexion des forfaits Free, Pro et Max à Claude.ai et Claude Code. Avec l'abonnement Claude, la voie permise est l'inverse : Claude (Claude Code ou claude.ai) travaille sur JobSync par son MCP.
2. **Offres des sites français** (pas d'API publique chez LinkedIn, Indeed, Welcome to the Jungle, HelloWork, APEC ; API Offres d'emploi de France Travail retirée du libre-service fin 2026) : alertes e-mail de chaque site → n8n lit Gmail → ajout par `POST /api/v1/jobs` avec `source`, `location`, `country`, `workplaceType`. Un analyseur par expéditeur, sans IA. Adzuna (API gratuite, une vingtaine de pays) pour l'international.
3. **Candidatures spontanées** : module qui cherche des entreprises qui recrutent par métier et zone (La Bonne Boite v2 de France Travail, en libre-service ; fiches de l'API Recherche d'entreprises de data.gouv), les range dans les pages Entreprise de JobSync (liste de suivi), prépare une lettre adaptée et un brouillon de mail. Envoi par Emeric seulement.
4. **Relances et suivi** : rappel ntfy à J+7 sans réponse, brouillon de relance dans Gmail (jamais envoyé automatiquement), lecture des réponses pour proposer le changement de statut.
5. ~~Interface en français~~ fait le 2026-12-18 (voir plus haut). À proposer à l'auteur plus tard : gros changement (plus de 200 fichiers), à rebaser sur `dev`.
6. **Mode campagne et alertes** (demande d'Emeric du 2026-12-18) : un interrupteur « Démarrer / arrêter la campagne » qui allume ou coupe tout le système d'alerte (nouvelles offres, rappels de relance, notifications). Notifications par messagerie plutôt que par e-mail : Telegram, Discord ou WhatsApp. Les sites d'offres n'envoient leurs alertes que par e-mail : c'est l'entrée (Gmail lu par n8n), la sortie vers Emeric passe par la messagerie choisie.

## Propositions à l'auteur

Publiées le 2026-12-18 avec l'accord d'Emeric : [Gsync/jobsync#198](https://github.com/Gsync/jobsync/pull/198) (filtre Région, depuis `feat/filtre-international`) et [Gsync/jobsync#199](https://github.com/Gsync/jobsync/pull/199) (Anthropic, depuis `feat/anthropic-provider`), vers `dev`. Une demande de modification se traite sur ces branches, puis se reporte sur `emeric`. Textes d'origine :

**PR 1 — feat(jobs): filter the jobs list by home or international region**

> Locations already have a `country` column, but nothing fills it and the jobs list cannot filter on it. This PR:
> - reads the country from the location label when it names one ("Montréal, QC, Canada" → CA; two-letter states like "Calgary, AB" are not taken for countries), using `Intl.DisplayNames`, so no country table to maintain;
> - adds an optional `country` field (ISO code or name) to API v1 `POST /jobs` and the MCP `add_job` / `update_job` tools, for importers that know it;
> - adds Settings > Region (home country), which backfills existing locations;
> - adds a Region facet (Home country / International) to the jobs filter popover, stored in the URL like the other facets.
>
> Tests: new `country.spec.ts`, region cases in `jobFacets.spec.ts` and `job.actions.spec.ts`; MCP tools fixture and chat snapshots updated for the new field. Release note fragment included.

**PR 2 — feat(ai): add Anthropic as an AI provider**

> Adds Claude models through `@ai-sdk/anthropic`, with the key saved in Settings > API Keys or `ANTHROPIC_API_KEY`. The models list comes from `GET /v1/models`, which also verifies the key. Registry, factory, verifier, usage labels and colors follow the existing providers. Tests: registry entry and provider count. Release note fragment included.
