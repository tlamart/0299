# Z99 · Entraîne ta mémoire.

Avant d’ajouter un texte à l’interface, déterminer si l’information peut être communiquée plus efficacement par la disposition, un symbole, une valeur numérique ou un changement d’état.

## Palette et iconographie

- Graphite `#11151B`, surface `#222932`, menthe `#A8DFCA`, texte `#F3F5F7` et secondaire `#A1ADB8`. Accents PAO avec lavande `#ACA8E8` pour la personne, sable `#D9B58A` pour l’action et bleu `#89BDE6` pour l’objet. Le nombre reste neutre.
- Réussite en vert `#62C995`, effort en ambre `#D6B77C` et correction en corail `#EF7777`. Les accents PAO identifient un élément. Les couleurs sémantiques décrivent un résultat, toujours avec un symbole ou un libellé. Les équivalents clairs sont dans `src/components/theme.ts`.
- Lucide, trait 2 et taille 20 dp par défaut. House, LayoutGrid, Layers et ChartNoAxesCombined pour les destinations. Play pour commencer ou reprendre, Settings pour les paramètres, SlidersHorizontal pour la session. Hash → UserRound, Zap ou Box pour les rappels. Eye révèle, Pencil modifie. Les évaluations utilisent RotateCcw, Activity, Check et Zap, avec les libellés complets.

## Navigation et composition

- Quatre onglets pour Accueil, PAO, Scènes et Progrès. Le monogramme intégré tient lieu d’en-tête à l’accueil. Les tâches ciblées occupent une route de pile au-dessus des onglets. Garder les marges système.
- L’accueil donne la priorité au parcours du jour et conserve l’accès direct aux cinq rappels express et à l’entraînement libre. Objectif 99 et Arcade se trouvent dans Progrès. Chaque écran Daily présente une étape et une action principale, avec la possibilité de passer. Le bilan montre les données réellement enregistrées.
- Une action principale pleine, des actions secondaires bordées et des actions tertiaires sans aplat. Utiliser les champs et boutons réutilisables de `src/components/ui.tsx`, les lignes de réglages, les indicateurs vectoriels de maîtrise, les interrupteurs natifs et les tuiles statistiques. Les nombres dominants sont tabulaires.
- Le texte nomme une action, exprime un état ou explique une exception. Les méthodes, diagnostics, prochaines révisions détaillées et réglages avancés s’ouvrent à la demande. Les suggestions gardent leur explication pédagogique.

## Accessibilité et mouvement

- Cibles tactiles de 48 dp, libellé accessible pour chaque bouton à icône seule, états sélectionnés ou désactivés et légendes qui ne reposent pas sur la seule couleur. Viser 4,5:1 pour le texte courant et 3:1 pour les limites de contrôles. Les textes longs se replient et les écrans défilent. Les évaluations passent dans le contenu défilant lorsque le texte système est très grand.
- Rebond et coche en cas de réussite, tremblement et correction persistante pour un oubli, ambre pour un rappel difficile. Les animations respectent la réduction système. Le mouvement, le retour haptique et les sons disposent de réglages indépendants et d’un aperçu dans Régularité.

## Scènes et épreuves

Une fiche de scène déroule ses paires dans l’ordre de restitution. Les couleurs PAO identifient les rôles. Un libellé et une action indiquent un champ manquant ou une scène à actualiser. La vue de rappel présente le titre et la saisie. Elle révèle la suite au moment de la correction.

Objectif 99 utilise dix chapitres accessibles et une vue de l’ensemble des 100 associations. Les marques graphiques sont accompagnées d’un état accessible. En Arcade, mettre le temps et la question au premier plan. Reporter les réglages et les records sur les écrans de préparation et de bilan.
