# SmartDeck AI — Design system (phase 1)

Source de vérité : `src/app/globals.css` (variables CSS) et `tailwind.config.ts` (mapping des classes).
Toute couleur passe par un token ; aucune valeur hexadécimale ne doit apparaître dans les composants.

## 1. Couleurs

Les tokens sont des triplets RGB, ce qui permet l'opacité (`bg-primary/20`) et le basculement clair/sombre
via la classe `.dark` sur `<html>`.

| Token Tailwind | Variable | Clair | Sombre | Usage |
|---|---|---|---|---|
| `bg` | `--bg` | #FAF8F6 | #15121C | Fond de page |
| `surface` | `--surface` | #FFFFFF | #1E1A27 | Cartes, panneaux, champs |
| `surface-2` | `--surface-2` | #F3EEEC | #2A2433 | Fonds secondaires, survol |
| `text` | `--text` | #28232D (encre) | #FAF8F6 | Texte principal |
| `muted` | `--muted` | #6C6660 | #B5ADA6 | Texte secondaire |
| `border` | `--border` | #EADFD8 | #3A3345 | Bordures |
| `primary` | `--primary` | #E58A52 | #E58A52 | Remplissages, anneaux de focus (jamais de texte sur fond clair) |
| `accent` | `--accent` | #A24D25 | #F2A36B | Texte d'accent, liens, eyebrows |
| `peach` / `rose` / `mauve` | `--peach` / `--rose` / `--mauve` | #F2A36B / #E9A5A5 / #B78AAE | idem | Dégradé de marque |
| `ink` | `--ink` | #28232D | #28232D | Texte posé sur un dégradé ou un bouton primaire |
| `success` | `--success` | #3A9E6A | idem | Succès |
| `danger` | `--danger` | #C23B35 | idem | Actions destructives (texte blanc) |
| `warn` | `--warn` | #F2A36B | idem | Avertissements |
| `sky` / `lime` | `--blue` / `--cyan` | #7BBDE9 / #DCE862 | idem | Réservés aux modèles de diapositives |

### Dégradés
- `bg-brand` : `--grad-btn` (#F2A36B → #E9A5A5). Boutons primaires, pastilles, icônes. Texte : `text-ink`.
- `bg-sunset` : `--grad` (#E58A52 → #E9A5A5 → #B78AAE). Grandes surfaces décoratives et texte animé `.grad-text`.
- `.grad-text` : `--grad-text` (#C0622E → #B9516F → #8A5A9A en clair, 3,9:1 sur fond clair ; `--grad` en sombre).

### Contrastes mesurés (WCAG 2.2)
| Paire | Ratio | Niveau |
|---|---|---|
| Encre #28232D sur bg-brand (#F2A36B) | 7,5:1 | AAA |
| Accent #A24D25 sur bg #FAF8F6 | 5,5:1 | AA |
| Accent #A24D25 sur blanc | 5,8:1 | AA |
| Muted #6C6660 sur bg #FAF8F6 | 5,3:1 | AA |
| Blanc sur danger #C23B35 | 5,3:1 | AA |
| Accent #F2A36B sur bg sombre #15121C | ≥ 7:1 | AAA |

Règle : le blanc n'est jamais posé sur un dégradé de marque (#E58A52 ne donne que 2,6:1).

## 2. Typographie
- Affichage : `font-display` (Plus Jakarta Sans), titres `h1`–`h4` en gras et serrés.
- Texte : `font-body` (Inter). Arabe : Noto Sans Arabic quand `html[lang="ar"]`.
- Classes : `.display-xl` (4,5 rem max), `.display-lg` (3,5 rem max), `.section-title`, `.eyebrow` (étiquette majuscule en accent).

## 3. Forme, élévation, surfaces
- Rayons : `rounded-card` (16 px), `rounded-card-lg` (24 px), boutons `rounded-xl`.
- Ombres : `shadow-soft` (repos), `shadow-lift` (survol, éléments mis en avant), `shadow-glow` (CTA).
- `.glass` : surface translucide avec flou, réservée aux barres collantes et aux panneaux flottants.

## 4. Mouvement
- Durées : `--dur-fast` 200 ms (survol), `--dur-base` 420 ms (apparitions). Courbe `--ease`.
- Effets globaux (`FxRoot`) : `.tilt` (inclinaison au pointeur), `.magnetic`, `.lift`, `.rv` (apparition au défilement), `[data-count]`, `[data-parallax]`, `.ripple-host`.
- `prefers-reduced-motion` : toutes les animations sont ramenées à 0,01 ms et `.rv` est visible.

## 5. Composants (`src/components/ui.tsx`)
- `Button` : variantes `primary` (bg-brand + encre), `outline`, `ghost`, `danger`, `soft` ; tailles `sm`, `md`, `lg`.
- `Toggle` : piste `bg-brand` quand active.
- `Badge` : `neutral`, `success`, `warn`, `sky`.
- `Card`, `Field`, `Input`, `Textarea`, `Select`, `Modal`, `EmptyState`, `Spinner`.

## 6. Règles de contribution
1. Ajouter une couleur = ajouter une variable dans `:root` et `.dark`, puis le mapping dans `tailwind.config.ts`.
2. Texte sur fond clair : `text-text`, `text-muted` ou `text-accent`. Jamais `text-primary`.
3. Texte sur `bg-brand` ou `bg-primary` : `text-ink`.
4. Toute nouvelle paire de couleurs doit atteindre 4,5:1 (texte normal) ou 3:1 (texte grand et icônes).
5. Les exceptions (overlay noir du mode présentation, badge des miniatures) sont documentées ici et ne sont pas des tokens.
