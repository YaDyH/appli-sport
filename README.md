# Appli sport

Application web installable (PWA) : séances guidées pour les élastiques, le poids du corps, les étirements, la course à pied, la natation et la danse, contrôle de la technique par vidéo et suivi des progrès.

Les séances et les vidéos restent sur l'appareil. Rien n'est envoyé à un serveur.

| Fichier | Rôle |
| --- | --- |
| `index.html` | L'application : contenu des séances, minuteur, journal |
| `technique.js` | Contrôle de la technique à partir d'une vidéo, et comptage en direct avec la caméra |
| `demo/demo.js` | Démonstrations : un personnage 3D animé pour chaque exercice (Three.js 0.180, licence MIT) |
| `demo/corps.bin`, `detail.webp`, `muscles.png` | Corps du personnage : maillage et squelette MakeHuman (licence CC0), relief et numéros des muscles ajoutés pour cette application |
| `img/` | Images des exercices, fabriquées à partir de ces démonstrations |
| `fonts/` | Polices Barlow et Barlow Condensed (licence OFL) |
| `sw.js` | Copie locale des fichiers, pour l'usage hors connexion |
| `manifest.webmanifest`, `icon-*.png` | Nom et icône sur l'écran d'accueil |
| `mediapipe/` | Détection du corps, MediaPipe 0.10.21 (Google, licence Apache 2.0) |
| `.nojekyll` | Demande à GitHub Pages de publier les fichiers tels quels |

Tester en local : `npx http-server -p 8080`, puis ouvrir `http://localhost:8080`.
Tester l'analyse : `node tests/technique.test.js`.

Les muscles allumés pour chaque exercice se règlent dans `index.html`, constante `MU` : avant le point-virgule les muscles prioritaires, après les muscles secondaires. La recherche par muscle utilise la même constante.

Idée de la recherche par muscle : [Gym Guide](https://thegymguide.github.io/). Le choix des nouveaux exercices s'appuie sur [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense). Textes et animations sont propres à cette application.

À chaque modification des fichiers, augmenter le numéro `sport-N` dans `sw.js`.
