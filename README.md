# Master Shop

Boutique e-commerce mono-vendeur construite avec React, Vite, TypeScript, Supabase et Vercel.

## Démarrage
1. Copier `.env.example` vers `.env.local`.
2. Renseigner l'URL Supabase et la clé publishable.
3. `npm install`
4. `npm run dev`

## Espaces
- Boutique : catalogue, recherche, favoris, panier, compte et commandes.
- Administration : réservée au compte vendeur vérifié `admin_shop@gmail.com`.
- Les autorisations sont contrôlées dans Postgres via RLS, pas seulement dans l'interface.

## Base de données
Le schéma est isolé sous le préfixe `shop_` dans le projet Supabase AURA RP. Il ne modifie pas les tables des autres applications. La fonction `shop_place_order` recalcule les prix et vérifie le stock côté serveur.

## Mise en production
Configurer dans Vercel :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

La clé publishable est prévue pour le navigateur et reste protégée par RLS. Ne jamais ajouter une clé `service_role` ou une clé secrète dans les variables `VITE_*`.

Le paiement PayPal réel et les zones/tarifs d'expédition doivent être configurés séparément par le titulaire adulte du compte marchand avant d'accepter des paiements ou des commandes internationales.
