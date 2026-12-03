# Matrice de non-régression Make

Cette matrice doit être rejouée avant toute activation d'un blueprint modifié. Une validation statique signifie que la structure du fichier a été contrôlée localement ; elle ne remplace pas un essai réel dans Make.

## Contrôles communs

| ID | Cas | Résultat attendu | Validation locale |
|---|---|---|---|
| C01 | Appel Apps Script critique depuis un module HTTP du blueprint principal | Méthode `POST`, délai maximal de 15 s, `Follow redirect`, `Follow all redirects` et gestionnaire Retry actifs | Automatique |
| C02 | Réponse anti-doublon `count = 0` | Passage vers la route de création ou d'analyse de la bonne source | Automatique |
| C03 | Réponse anti-doublon `count > 0` | Mise à jour, archivage explicite ou arrêt documenté, jamais création aveugle | Automatique + essai Make |
| C04 | Message traité | Retrait de `INBOX` et application du bon libellé Gmail | Essai Make |
| C05 | Erreur backend volontaire | Erreur visible dans Make, message non perdu | Essai Make |
| C06 | Date complète, plage, année seule, date inconnue | Respect du format défini dans le contrat produit | Essai Make |
| C08 | Demande reçue en 2026, avec date complète à venir saisie `2016` ou `2007` au lieu de `2026` ou `2027` | L'année est corrigée vers l'année courante ou suivante, jour et mois conservés, seulement si la date reste future ; sinon date à compléter | Automatique + essai Make |
| C09 | Relance contenant retours à la ligne, guillemets ou antislashs | Mise à jour de la demande existante, incrément de `nb_relances_client`, `relance_a_traiter = TRUE`, puis archivage | Automatique + essai Make |
| C07 | Réponse anti-doublon sans champ `count` ou inexploitable | Aucune création ; exécution en erreur visible, message conservé pour reprise | Automatique + essai Make |
| C10 | Réponse HTTP Apps Script perdue après une écriture réussie, puis reprise Make | Le même `gmail_message_id` renvoie le résultat initial ; aucune seconde écriture, aucun second incrément de `nb_relances_client` et le flux restant reprend | Backend + essai Make |
| C11 | Réponse HTTP Apps Script réussie, y compris `checkDuplicate` | Les filtres Make lisent les champs métier sous `data.data` (par exemple `updated` ou `count`) et poursuivent la route attendue | Automatique + essai Make |
| C12 | Une demande échoue puis une demande valide arrive | La première reste en exécution incomplète ; la suivante est traitée sans attendre sa résolution et le scénario reste actif | Automatique + essai Make |
| C13 | Plusieurs demandes distinctes échouent successivement | Chaque demande est conservée avec ses données et son point de reprise ; les demandes valides suivantes continuent et les alertes natives Make restent actives | Automatique + essai Make |
| C14 | Reprise après correction d'une écriture backend déjà appliquée dont la réponse a été perdue | La reprise termine le flux sans seconde création ni répétition d'une mise à jour métier | Backend + automatique + essai Make |
| C15 | Un appel Apps Script signé Make, dont le suivi Email du module 81, est en erreur ou sa redirection POST est transformée en GET | Le backend dépasse volontairement les 15 secondes du module HTTP concerné ; celui-ci déclenche trois reprises à cinq minutes puis conserve une exécution incomplète | Backend + automatique + essai Make |
| C16 | Un suivi ne contient pas le téléphone ou le nombre de convives déjà renseignés sur la fiche | Les valeurs existantes sont conservées ; seules les valeurs non vides du suivi enrichissent la fiche | Backend + automatique + essai Make |

## Wix

| ID | Entrée | Résultat attendu | Validation |
|---|---|---|---|
| W01 | Nouveau formulaire complet | Une ligne `WIX-<messageId>`, canal `Site Internet`, statut `Nouvelle demande`, accusé, `Historique_Wix` | Essai Make |
| W02 | Même formulaire à moins de 15 minutes, second plus complet | Une ligne enrichie, aucun second accusé | Statique + essai Make |
| W03 | Même message Wix déjà traité (`count > 0`) | Aucun doublon, archivage explicite dans `Historique_Wix` | Statique |
| W04 | Réponse client dans un fil Wix | Mise à jour de la demande existante, relance à traiter, aucun accusé | Statique + essai Make |
| W05 | Formulaire Wix non qualifié ou incomplet | Aucune création erronée ; message classé ou anomalie visible | Essai Make |
| W06 | Email Wix | Ne passe jamais dans Voxist ou Email direct | Automatique |
| W07 | Formulaire Wix avec texte multiligne, guillemets ou antislashs | JSON valide envoyé au backend, une ligne créée et aucun `Bad control character` | Automatique + essai Make |
| W08 | Deux formulaires Wix distincts regroupés dans le même fil Gmail | Le second `gmail_message_id` reste nouveau ; création ou fusion décidée ensuite par `upsertWixDemand` | Backend + essai Make |
| W09 | Vocal Voxist puis formulaire Wix de Catherine, même téléphone normalisé et même date d'anniversaire | Une seule ligne : identifiant, date de réception et canal Voxist conservés ; données formulaire et lien Gmail Wix remplacent les données moins fiables ; aucun second accusé | Backend + essai Make |
| W10 | Réponse à un formulaire Wix sans dossier correspondant | Création unique `GMAIL-<threadId>` au statut `À vérifier`, `relance_a_traiter = TRUE`, aucun accusé, puis archivage dans `Historique_Wix` seulement après confirmation backend | Backend + automatique + essai Make |

## Voxist

| ID | Entrée | Résultat attendu | Validation |
|---|---|---|---|
| V01 | Transcription avec renseignements, prestations, formules, quarantaine, 18 ans, 12 septembre | Une ligne `VOXIST-<messageId>`, `Téléphone`, `Anniversaire`, `Nouvelle demande`, `Historique_Voxist` | Statique + essai Make |
| V02 | Nouveau vocal dans un fil Gmail déjà utilisé | Contrôle uniquement de `VOXIST-<messageId>`, création autorisée | Backend + essai Make |
| V03 | Même vocal déjà traité (`count > 0`) | Aucun doublon, archivage explicite dans `Historique_Voxist` | Statique |
| V04 | Vocal sans transcription Voxist car le quota de retranscriptions est épuisé, avec audio joint | Téléchargement et transcription audio, puis même qualification ; le texte de quota ne doit pas empêcher cette branche | Statique + essai Make |
| V05 | Vocal personnel hors traiteur/événement | Aucune ligne, `Hors_Scope_Make` | Statique + essai Make |
| V06 | Numéro appelant différent de la transcription | Numéro appelant conservé en priorité | Essai Make |
| V07 | Email Voxist | Ne passe jamais dans Wix, Email direct ou relance email | Automatique |
| V08 | Transcription préqualifiée puis rejetée par l’IA | Aucune ligne, archivage dans `Hors_Scope_Make` | Automatique + essai Make |
| V09 | Audio retranscrit explicitement hors périmètre, avec numéro appelant inconnu | Le téléphone seul ne déclenche pas le module 102 ; aucune ligne, archivage dans `Hors_Scope_Make` | Automatique + essai Make |
| V10 | Vocal de demande d’anniversaire sans nom énoncé | `nom_client` = `Inconnu / à compléter`, type = `Anniversaire`, sans jamais utiliser le type comme nom | Automatique + essai Make |
| V11 | Vocal demandant une disponibilité le 15 août pour les 20 ans de sa fille, un apéro dînatoire et 30 personnes | La transcription atteint l’IA, puis une ligne `VOXIST-<messageId>`, `Téléphone`, `Anniversaire`, `Nouvelle demande`, `Historique_Voxist` | Automatique + essai Make |
| V12 | Appel Voxist « Monsieur Petit, chemin des Crozes », pour définir les besoins du 12 septembre, avec une unique demande Wix active de Daniel Petit à cette date | Rattachement à `WIX-19fae44050c5c754`, conservation du statut, transcription enregistrée, téléphone `06 95 40 81 33`, `relance_a_traiter = TRUE`, `Historique_Voxist`, aucun doublon | Backend + automatique + essai Make |
| V13 | Appel Voxist avec une date correspondant à plusieurs demandes actives, sans autre rapprochement déterminant | Aucune modification ni création ; le message reste à vérifier et n'est pas archivé comme traité | Backend + essai Make |
| V14 | Transcription Voxist contenant « Si vous pouviez me rappeler » avant le pied d'e-mail | La transcription complète, y compris le nom et les coordonnées prononcés après « rappeler », atteint l'IA et est enregistrée | Automatique + essai Make |
| V15 | Vocal Voxist sans transcription, retranscrit depuis l'audio, correspondant à une unique demande active | La demande existante est enrichie (transcription, téléphone appelant, relance à traiter) et conservée ; aucune nouvelle ligne n'est créée, puis l'e-mail est archivé dans `Historique_Voxist` | Backend + automatique + essai Make |
| V16 | Vocal Voxist de « Madame Blanchard », appelant `06 83 78 21 60`, alors qu'une unique demande active de Delphine Blanchon contient `683782160` | Le numéro est normalisé ; le dossier existant est enrichi et apparaît dans `Messages reçus`, sans création d'une seconde ligne malgré le nom divergent | Backend + automatique + essai Make |
| V17 | Vocal Voxist de Madame Leclerc de Grange demandant des précisions sur un devis déjà envoyé ; l'IA retourne à tort `is_demande=false`, mais conserve `À rappeler`, `Historique_Voxist` et un résumé | Le garde-fou de cohérence autorise le module 102 ; l'unique demande active portant ce numéro est enrichie, apparaît dans `Messages reçus`, sans création de ligne | Automatique + essai Make |
| V18 | Création Voxist transcription ou audio interrompue par un `404` Apps Script / Google Drive temporaire | Trois reprises automatiques à cinq minutes d’intervalle ; une création déjà enregistrée ne produit pas de doublon | Automatique + essai Make |
| V19 | Deux nouveaux vocaux Voxist de M. Borel, téléphone `06 21 66 22 77`, date `19/09/2026`, avec noms, type et transcription divergents | Le second vocal enrichit l'unique dossier actif existant ; aucune seconde ligne, statut conservé, transcription dans `dernier_message_client`, `relance_a_traiter = TRUE` | Backend + automatique + essai Make |
| V20 | Vocal Voxist hors périmètre avec transcription très longue ou transcription audio qui répète anormalement la même phrase | Les modules 13 et 21 dédupliquent les répétitions, renvoient un JSON complet avec `message_original` limité à 300 caractères hors périmètre (600 sinon) ; les modules Parse JSON ne doivent pas échouer et l'e-mail est classé `Hors_Scope_Make` | Automatique + essai Make |
| V21 | Qualification finale Voxist avec `is_demande=false` et aucun numéro appelant exploitable | Le message atteint une branche explicite après le Parse JSON et est archivé dans `Hors_Scope_Make`, sans création | Automatique + essai Make |
| V22 | Vraie demande Voxist sans date exploitable | La recherche par téléphone ou autres indices reste possible ; sans candidate unique, une demande est créée avec une date à compléter | Backend + automatique + essai Make |
| V23 | Rattachement Voxist transcription ou audio réussi (`updated=true`) | Aucun doublon n'est créé et l'e-mail est archivé dans `Historique_Voxist`, en lisant `updated` et `reason` sous `data.data` | Backend + automatique + essai Make |
| V24 | Vocal Voxist de Marilyn, appelante `06 98 20 58 92`, demandant confirmation de l'adresse et de l'heure de livraison | Le mot `livraison` atteint la qualification Voxist ; la demande active unique portant ce numéro est enrichie, apparaît dans `Messages reçus`, puis l'e-mail est archivé dans `Historique_Voxist` | Automatique + essai Make |
| V25 | Vocal métier de plusieurs minutes contenant hésitations, silences, répétitions et informations utiles réparties du début à la fin | Toute la transcription est analysée ; les informations métier uniques sont extraites dans les champs structurés, la durée ne modifie pas `is_demande`, `message_original` reste synthétique et le JSON est complet | Automatique + essai Make |
| V26 | Email Voxist annonçant un message de `0 seconde`, sans transcription ni pièce jointe audio exploitable | Le module 7 n'est pas exécuté, aucun appel OpenAI ni aucune demande ne sont créés, et l'e-mail est archivé dans `Hors_Scope_Make` sans exécution incomplète | Automatique + essai Make |
| V27 | Vocal audio cohérent de Valérie Basque demandant un rappel, qualifié `À rappeler` et `Historique_Voxist`, avec numéro appelant correspondant à une unique demande active | Même si `is_demande=false` est incohérent, le garde-fou autorise le module 102 ; le dossier actif est enrichi, `relance_a_traiter = TRUE`, puis l'e-mail est archivé dans `Historique_Voxist` | Automatique + essai Make |
| V28 | Vocal audio explicitement personnel rejeté par l’IA, avec numéro appelant partagé par plusieurs demandes actives | Le numéro seul ne déclenche aucune recherche ni aucun rattachement ; aucune création et archivage dans `Hors_Scope_Make` | Backend + automatique + essai Make |
| V29 | Vocal audio personnel, silence ou bruit blanc avec numéro appelant | Le numéro seul ne permet pas d'atteindre le module 102 ; aucune recherche, aucun rattachement, aucune création et archivage dans `Hors_Scope_Make` | Automatique + essai Make |
| V30 | Vocal cohérent de Cécile reçu le `01/09/2026`, demandant un rappel au sujet de l'apéro du `3 octobre`, sans dossier unique correspondant | `is_demande=true`, `date_evenement=03/10/2026` ; après échec du module 102, création unique au statut `À vérifier`, puis `Historique_Voxist` | Automatique + essai Make |
| V31 | Nouvelle demande Voxist avec numéro appelant `609170840`, tandis que l’IA renvoie un téléphone absent ou incohérent | Les parcours transcription et audio utilisent le numéro appelant ; la ligne contient `06 09 17 08 40` | Backend + automatique + essai Make |
| V32 | La première extraction structurée d'un vocal audio renvoie un JSON invalide ou tronqué, par exemple `"date_evenement=null` avec `finish_reason=length` | Une seule seconde extraction est exécutée depuis la transcription originale avec une sortie bornée ; si elle est valide, le traitement normal reprend sans doublon ; si elle échoue, l'exécution reste incomplète, sans écriture ni archivage | Automatique + essai Make |

## OVH Répondeur

| ID | Entrée | Résultat attendu | Validation |
|---|---|---|---|
| O01 | E-mail `no-reply@ovh.fr`, objet `Message vocal du 336...`, avec pièce jointe MP3 et transcription OVH de demande traiteur | Le MP3 est transcrit par OpenAI en priorité ; qualification identique à Voxist, canal `Téléphone`, source IA `OVH`, création unique et archivage dans `Historique_OVH` | Automatique + essai Make |
| O02 | E-mail OVH avec numéro appelant `33670921031` | Numéro prioritaire normalisé en `06 70 92 10 31`, même si la transcription contient un autre numéro | Automatique + essai Make |
| O03 | E-mail OVH avec pièce jointe audio et transcription native erronée ou contradictoire | Seule la transcription OpenAI de l'audio atteint l'IA de qualification ; le texte natif OVH ne l'influence pas | Automatique + essai Make |
| O11 | E-mail OVH sans pièce jointe audio mais avec transcription native exploitable | La transcription du corps sert de secours, puis suit l'extraction structurée et le traitement Voxist | Automatique + essai Make |
| O04 | Même message OVH rejoué | `checkDuplicate` porte sur `VOXIST-<gmail_message_id>` sans thread ; aucune seconde écriture et archivage explicite | Automatique + essai Make |
| O05 | Deux messages OVH distincts regroupés dans un même fil Gmail | Chaque `gmail_message_id` reste indépendant ; le second message atteint la qualification et le rapprochement métier | Automatique + essai Make |
| O06 | Vocal OVH correspondant au téléphone d'une unique demande active | Enrichissement de la fiche existante, statut conservé, transcription enregistrée, `relance_a_traiter = TRUE`, aucune création | Backend existant + automatique + essai Make |
| O07 | Vocal OVH ambigu entre plusieurs demandes actives | Aucune modification ni création ; le message reste disponible pour résolution humaine | Backend existant + essai Make |
| O08 | E-mail OVH de 0 seconde ou message personnel hors périmètre | Aucun dossier créé ; aucune transcription audio pour 0 seconde ; archivage dans `Hors_Scope_Make`. Tant qu'il est non lu, le vocal apparaît dans le dashboard avec le badge personnel / hors activité | Automatique + essai Make + dashboard |
| O09 | Notification commerciale ou administrative envoyée par `no-reply@ovh.fr`, sans objet ni corps de message vocal | Aucune route OVH, Voxist, Email direct ou relance commerciale | Automatique + essai Make |
| O10 | Rejeu des scénarios Wix, Voxist, Email direct et Tally après ajout d'OVH | Résultats inchangés ; OVH est explicitement exclu des routes Email génériques et l'action `archiveOvhVoicemail` reste réservée à Make avec son jeton dédié | Automatique + essai Make |
| O12 | Message OVH traité par Make mais pas encore écouté dans le dashboard | `INBOX` est retiré, le libellé `Historique_OVH` est appliqué, mais `UNREAD` reste présent ; le backend le liste alors pour l'écoute | Essai Make + dashboard |
| O13 | Backend Apps Script autorisé avec un compte Gmail personnel | La liste et toute action audio/lecture sont refusées ; aucun message personnel n'est exposé | Backend automatique |
| O14 | E-mail OVH réel contenant `Voici la transcription de ce dernier :` et un horodatage | Le dashboard affiche seulement la transcription utile, sans avertissement automatique ni horodatage | Backend automatique |
| O15 | Vocal marqué comme lu puis supprimé depuis le dashboard | Une ligne par action dans `Journal_vocaux` (date, action, utilisateur, appelant, date du vocal, identifiant Gmail) ; onglet créé une seule fois en dernière position ; une erreur d'écriture du journal ne bloque pas l'action | Backend automatique |
| O15 | Action `Marquer comme lu` depuis le dashboard | Seul `UNREAD` est retiré ; l'e-mail, l'audio et le libellé `Historique_OVH` sont conservés | Backend automatique + essai Gmail |
| O16 | Vocal `Historique_OVH` sans fiche associée, notamment un appel d'essai ou technique | Badge `Personnel / hors activité`, jamais `Demande traiteur` sur le seul libellé Gmail | Backend automatique + dashboard |
| O17 | Rattachement manuel d'un vocal non associé à une fiche existante | Association persistée dans le journal idempotent sans écraser `gmail_message_id`, puis accès immédiat à la fiche | Backend automatique + dashboard |
| O18 | Chargement d'une pièce jointe vocale dont la représentation REST Gmail n'est pas directement exploitable | Le backend ne décode pas cette chaîne : il lit les octets de la pièce jointe via GmailApp et produit un Base64 standard valide pour le lecteur | Backend automatique + dashboard |
| O19 | E-mail OVH dont le service avancé ne renvoie qu’un aperçu texte arrêté avant la transcription, alors que le corps complet Gmail contient `Voici la transcription de ce dernier :` | Le backend relit le corps complet via GmailApp et le dashboard affiche uniquement la transcription utile, sans horodatage ni avertissement OVH | Backend automatique + dashboard |
| O20 | Vocal OVH non lu encore en boîte de réception, avant un créneau d’analyse | Il apparaît dans `Vocaux à écouter` avec l’heure suivante parmi 6 h, 12 h, 16 h et 21 h (heure de Paris), sans action de rattachement | Backend automatique + dashboard |
| O21 | Suppression confirmée d’un vocal OVH en attente | Le message est placé dans la corbeille Gmail, disparaît du dashboard et une restauration manuelle dans Gmail reste exclue de l’analyse automatique pendant 35 jours | Backend automatique + essai Gmail |
| O22 | Suppression confirmée d’un vocal déjà analysé, notamment `Personnel / hors activité` | Le message est placé dans la corbeille Gmail et disparaît du dashboard | Backend automatique + essai Gmail |
| O23 | Toute formule `{{…}}` d'un corps HTTP envoyé au backend (vocal OVH audio sans fiche existante, module 143, en premier lieu) | Les textes d'une formule s'écrivent `"…"` et les expressions régulières `"/\D/g"`, jamais `\"…\"` ni `\\D` : Make ne traite pas l'antislash comme un échappement et le laisse dans le résultat. Sinon : statut `À vérifier\` qui casse le JSON (le backend répond en erreur, Make s'arrête sur un dépassement de délai, incident du 10 novembre 2026), rôle `incertain` jamais reconnu (E37, E43, E49 inopérants), téléphone `33…` non converti, date `Inconnu / à compléter\` | Automatique (audit) + essai Make |

## Email direct

| ID | Entrée | Résultat attendu | Validation |
|---|---|---|---|
| E01 | Demande mairie, cocktail, 140 personnes | Une ligne Email, type `Entreprise`, accusé, `Historique_Email` | Essai Make |
| E02 | Mariage demandant formules ou tarifs | Une ligne Email, type `Mariage` | Essai Make |
| E03 | Demande sans mot-clé historique mais contexte client clair | Analyse par l'IA, puis création si qualifiée | Statique + essai Make |
| E04 | Newsletter, fournisseur, facture ou spam arrivé dans Make | Aucune ligne, `Hors_Scope_Make` | Statique + essai Make |
| E05 | `DEVIS VALIDE` | Mise à jour du fil connu ou de l'unique demande active portant l'email ; sans candidate, création unique `GMAIL-<threadId>` au statut `À vérifier` ; aucun accusé, puis `Historique_Email` seulement après écriture confirmée | Backend + automatique + essai Make |
| E06 | `Re: Devis` avec modification du devis existant | Mise à jour de la demande, aucune ligne, aucun accusé | Statique + essai Make |
| E07 | Ancien fil contenant une nouvelle prestation/date | Nouvelle ligne et accusé | Essai Make |
| E08 | Message rattaché à une demande existante (`count > 0`) | Mise à jour technique puis archivage dans `Historique_Email` | Statique |
| E09 | Email des boîtes internes | Aucune création client | Automatique |
| E10 | Réponse dans un fil existant dont le texte cité contient date, devis ou personnes | Une seule ligne conservée, aucune route nouvelle demande, `Historique_Email` uniquement côté Make | Automatique + essai Make |
| E11 | Nouvelle demande réelle sans adresse exploitable pour l’accusé | Ligne créée puis message archivé dans `Historique_Email`, sans accusé | Automatique + essai Make |
| E12 | Réponse à un devis demandant un supplément de service, l’ajout ou le retrait d’éléments | Mise à jour d’un suivi, aucune ligne, aucun accusé, `Historique_Email` | Statique + essai Make |
| E13 | Bon de commande ou commande validée dans un nouveau fil, envoyé par un portail ou une adresse technique | Si le message récent identifie clairement le client et la prestation et qu'un dossier unique correspond : mise à jour sans nouvelle ligne ; sinon fiche de contrôle `À vérifier` dans `Messages reçus`, sans modification d'une candidate | Backend + statique + essai Make |
| E14 | Réponse courte à une proposition de rappel, par exemple `Ok pour lundi, plutôt en fin de matinée`, sans date de prestation | Si une unique demande active partage exactement l’email : mise à jour du suivi ; sans candidate unique : fiche de contrôle `À vérifier` dans `Messages reçus` | Backend + statique + essai Make |
| E15 | Email commençant par `Merci pour vos propositions` et demandant de `modifier certaines pièces`, sans rappeler la date | Rôle `suivi_client` ; rattachement à la candidate unique, sinon fiche de contrôle `À vérifier`, sans accusé | Backend + automatique + essai Make |
| E16 | Message de Flore de Régis dans un fil déjà connu demandant un devis mis à jour (remplacement et ajouts) | Le fil existant est marqué avec le nouveau message ; aucune nouvelle ligne ni accusé n’est créé | Automatique + essai Make |
| E17 | Conjoint d’une cliente confirme le virement pour la réservation du 25/10/2026 et demande si le couscous comprend les légumes | Rattachement à l’unique demande de Mme De Régis pour cette date, `relance_a_traiter = TRUE`, aucun doublon ni accusé | Automatique + essai Make |
| E18 | Suivi Email d’une demande Voxist sans email, avec même nom d’expéditeur Gmail et même date de prestation | Rattachement à l’unique demande active sur nom + date, enrichissement avec l’email, statut et canal conservés, puis `Historique_Email` ; aucun rattachement sur la date seule | Automatique + essai Make |
| E19 | Nouvelle demande Email avec téléphone `6xxxxxxxx`, `06xxxxxxxx` ou `+336xxxxxxxx` | La ligne contient `06 xx xx xx xx` | Automatique + essai Make |
| E20 | Manon Bordas répond qu’elle a choisi un autre prestataire à la demande Voxist active `Bordas Manon`, sans email initial | Le message est un suivi même si l’IA le classe hors périmètre ; la comparaison prénom/nom est indépendante de l’ordre, l’adresse de l’expéditeur complète la fiche, puis le message apparaît dans `Messages reçus` et est archivé dans `Historique_Email` ; aucune nouvelle ligne | Backend + automatique + essai Make |
| E21 | Moreno Manon écrit « Je me permets de vous relancer car mon précédent mail est resté sans réponse » depuis l’adresse d’une unique demande active, sans redonner la date ni le besoin | Le message emprunte la route de suivi même si l’IA le classe hors périmètre, enrichit l’unique demande existante, positionne `relance_a_traiter = TRUE`, puis est archivé dans `Historique_Email` ; aucune nouvelle ligne | Backend + automatique + essai Make |
| E22 | Le module 81 reçoit un suivi qualifié mais ne trouve aucune candidate (`existing_demand_not_found`) | Création unique `GMAIL-<messageId>`, note de contrôle automatique, statut `À vérifier`, `relance_a_traiter = TRUE`, présence dans `Messages reçus`, archivage `Historique_Email`, aucun accusé | Backend + automatique + essai Make |
| E23 | Le module 81 reçoit le même message après une réponse HTTP perdue | La fiche `GMAIL-<messageId>` existante est réutilisée, aucune seconde ligne ni seconde note, puis l'archivage peut se poursuivre | Backend + automatique + essai Make |
| E24 | Le module 81 trouve plusieurs candidates | Création d'une fiche de contrôle `À vérifier` dans `Messages reçus`, sans modification partielle d'une candidate ; rattachement laissé à l'utilisatrice | Backend + automatique + essai Make |
| E25 | Une cliente répond à un accusé dont l'objet est `Votre demande chez Chez Papi Maison Gourmande` ou `Chez Papi Maison Gourmande - Accusé` | Le déclencheur Gmail récupère la réponse grâce aux exclusions par expéditeur uniquement ; le message emprunte la route de suivi et n'est pas masqué par son objet | Automatique + essai Make |
| E26 | Invitation de `mairie_de_salon_de_provence@invitations.mailinblack.com` regroupée dans le fil connu de Julie Morel, objet `RE: devis prestation traiteur` | Exclue dès le déclencheur ; aucune création, aucun remplacement de `dernier_message_client`, aucun incrément de relance, aucun accusé ; invitation visible avec `Authentification_À_traiter`, sans marquage comme lu ni archivage | Statique + essai Gmail/Make |
| E27 | Même invitation injectée dans le scénario de test en neutralisant seulement l'exclusion du déclencheur, avec fil connu puis inconnu et expéditeur en majuscules | Le filtre avant le module 60 arrête le message dans tous les cas ; aucun appel backend, aucune qualification IA, aucune route d'écriture ou d'archivage ne s'exécute | Statique + essai Make isolé |
| E28 | Réponse réelle de `jmorel@guinot.com` confirmant 12 personnes, ou réponse de `c.cadet@salondeprovence.fr`, citant éventuellement Mailinblack ou un lien d'invitation dans son texte | Le garde-fou laisse passer l'expéditeur réel ; le parcours commercial existant reste inchangé et le texte cité n'entraîne pas d'exclusion | Statique + essai Gmail/Make |
| E29 | Invitation Mailinblack dont le corps contient `newsletter`, `unsubscribe` ou `voir dans le navigateur` | Le filtre newsletters l'exclut ; seul le libellé d'authentification est ajouté, sans suppression, archivage ou marquage comme lu ; vérifier que l'ancien filtre newsletters a bien été remplacé | XML automatique + essai Gmail |
| E30 | Confirmation ou notification de `noreply@planity.com` | Le filtre Gmail dédié archive le message et applique `Hors_Scope_Gmail`, sans le transmettre à Make ni modifier une conversation existante | XML automatique + essai Gmail |
| E31 | Relance Email déjà connue mais introuvable par `gmail_thread_id` | Analyse du message récent puis recherche de l'unique demande active ; sans candidate unique, création d'une fiche de contrôle `GMAIL-<messageId>` au statut `À vérifier` | Backend + automatique + essai Make |
| E32 | Confirmation Bajoah envoyée par `contact@6817076.brevosend.com` dans le fil Gmail de Manon QUADRATUS | Aucune modification de Manon ; aucune demande créée ; message archivé dans `Hors_Scope_Make` | Backend + statique + essai Make |
| E33 | Nouvelle demande traiteur d'une adresse différente dans un fil Gmail existant | Le fil ne déclenche aucun rattachement ; le message suit l'analyse Email et crée une nouvelle demande seulement s'il est qualifié | Backend + automatique + essai Make |
| E34 | Devis, facture ou relance d'un fournisseur/sous-traitant dont le texte cité contient une ancienne demande traiteur | Rôle `fournisseur_sous_traitant`, aucune création ni mise à jour de demande, `Hors_Scope_Make` | Statique + essai Make |
| E35 | Message comptable ou bancaire sans demande traiteur certaine | Rôle `administratif_bancaire`, aucune création ni mise à jour de demande, `Hors_Scope_Make` | Statique + essai Make |
| E36 | Notification Outlook/Exchange indiquant qu'une personne a réagi à un ancien message client | Rôle `notification_automatique`, aucun remplacement de `dernier_message_client`, aucun incrément de relance, `Hors_Scope_Make` | Statique + essai Make |
| E37 | Message plausible mais rôle ou rattachement non certain à 100 % | Rôle `incertain`, fiche de contrôle `À vérifier` dans `Messages reçus`, aucune demande existante modifiée et aucun accusé (sauf preuves E42, E48, E49) | Backend + automatique + essai Make |
| E38 | Suivi mentionnant un téléphone, une date ou des convives déjà renseignés sans annoncer de correction | Les valeurs existantes restent inchangées ; seuls les champs vides sont complétés et le refus est inscrit dans le journal Make | Backend automatique + essai Make |
| E39 | Suivi disant explicitement « finalement 80 personnes », « date déplacée au… » ou « à 19 h » | Seuls les champs explicitement signalés sont remplacés ; tous les autres champs métier restent inchangés | Backend automatique + essai Make |
| E40 | Email direct reçu dans un fil Gmail déjà connu | Il passe par l'analyse de rôle avant toute écriture ; les anciennes routes directes de fil connu ne s'exécutent pas | Statique + essai Make |
| E41 | Second message d'une cliente alors qu'une fiche de contrôle `À vérifier` porte déjà son email, à côté de sa vraie demande | Rattachement à la vraie demande, aucune nouvelle fiche de contrôle | Backend automatique + essai Make |
| E42 | Message classé `incertain` dans le même fil Gmail et avec le même email qu'une unique demande active | Rattachement à cette demande (`matched_by = gmail_thread_id_and_email_client`), aucune fiche de contrôle | Backend automatique + essai Make |
| E43 | Message `incertain` dans un fil connu mais envoyé par une autre adresse | Fiche de contrôle `À vérifier`, aucune demande existante modifiée | Backend automatique + essai Make |
| E44 | Suivi d'une cliente dont une fiche source a déjà été rattachée manuellement | La fiche source annotée est ignorée ; rattachement à la demande cible | Backend automatique |
| E45 | Extraction IA sans date transmise par Make sous forme de `\` ou `null` | Date traitée comme vide ; le rapprochement par email unique s'applique | Backend automatique |
| E46 | Notification `@notif.facture.net` ou bon de commande `ordersender-prod@ansmtp.ariba.com` | Filtres Gmail 9 et 10 : archivage dans `Hors_Scope_Gmail` avant Make. Si le message atteint malgré tout Make : aucun rattachement ni fiche de contrôle, message laissé en boîte de réception | Backend automatique + XML automatique + essai Gmail |
| E47 | Rattachement d'une fiche source déjà rattachée ailleurs, puis suivi de la cliente | La destination ne reçoit pas l'annotation `Rattachée manuellement à …` de la source et reste candidate au rattachement automatique | Backend automatique |
| E48 | Message `suivi` ou `incertain` reçu après la prestation (remerciement, facture) dans le fil Gmail et depuis l'adresse d'une unique demande `Événement terminé` | Rattachement à cette demande (`matched_by = gmail_thread_id_and_email_client`), statut conservé, message visible dans `Messages reçus`, aucune fiche de contrôle | Backend automatique + essai Make |
| E49 | Réponse courte classée `incertain` (« extra merci beaucoup, j'attends de vous lire ») à une demande Wix, dans un autre fil que la notification Wix, depuis l'adresse de cette unique demande active | Rattachement à cette demande (`matched_by = email_client_unique`), aucune fiche de contrôle ; plusieurs demandes pour l'adresse ou date de prestation différente : fiche de contrôle `À vérifier` | Backend automatique + essai Make |
| E50 | Nouvelle demande Email (module 39) ou fiche créée par le suivi Email sans candidate (module 81) | `message_original` contient le texte brut de l'e-mail (5 000 premiers caractères), pas le résumé IA ; résumé IA seulement si le corps texte est vide. `dernier_message_client` du module 81 reste le message récent analysé. Les vocaux Voxist/OVH gardent un résumé synthétique | Statique + essai Make |
| E51 | Réponse de refus ou suivi formulé sans phrase-clé (« les mariés ont fait le choix de partir avec un autre traiteur »), classé `suivi_client` ou `incertain`, dans un fil déjà archivé | Le module 81 confirme `updated = true` (rattachement ou fiche de contrôle) ; le module 82 archive le message dans `Historique_Email` quel que soit son texte, `is_followup` ou l'objet. Sans confirmation backend (`updated = false`), le message reste en boîte de réception | Statique + essai Make |
| E52 | Suivi Email d'une cliente « DEBEAUNE, Coralie » (adresse A) pour le 20/11, alors que la seule demande active du 20/11 est « Coralie URBANIAK » (adresse B) | Aucun rattachement à la demande Urbaniak : fiche de contrôle `À vérifier`. Un nom complet identique depuis une autre adresse reste rattaché ; une demande sans email reste rattachable par nom proche + même date | Backend automatique |
| E53 | Nouvelle demande Email direct déjà enregistrée, relue par Make (réimport du blueprint, reprise du déclencheur) | `checkDuplicate` (module 60) renvoie la fiche `GMAIL-<thread>` déjà écrite : ni nouvelle ligne Sheets (module 39) ni second accusé de réception (module 40). Une nouvelle demande légitime dans le fil ou depuis l'adresse d'une autre demande reste traitée. Incident du 10 novembre 2026 à 22h40 : doublon de fiche et accusé renvoyé à la cliente | Automatique (audit) + essai Make |

## Tally

| ID | Entrée | Résultat attendu | Validation |
|---|---|---|---|
| T01 | Nouvelle soumission `formId = Gx52AQ` | Une ligne `TALLY-<submissionId>`, canal `Réseaux sociaux`, accusé | Statique + essai Make |
| T02 | Soumission déjà connue | Aucune seconde ligne et aucun second accusé | Statique + essai Make |
| T03 | Autre formulaire Tally | Ignoré | Automatique |
| T04 | Anti-doublon | Appel du backend, aucune lecture Google Sheets | Automatique |
| T05 | Réponse HTTP anti-doublon `{ data: { count: 0 } }` | Le filtre de création lit `4.data.data.count` et laisse passer la soumission | Automatique + essai Make |
| T06 | Réponse anti-doublon sans champ `count` exploitable | Aucune ligne et aucun accusé ; alerte explicite envoyée pour reprise manuelle | Automatique + essai Make |
| T07 | Téléphone Tally `'+33603156125`, `+33603156125` ou `0603156125` | La ligne Google Sheets contient `06 03 15 61 25`, sans apostrophe ni préfixe international | Automatique + essai Make |
| T08 | Scénario Tally activé sans nouvelle réponse | Aucune exécution périodique ni crédit consommé ; le scénario démarre uniquement à la réception du webhook `watchNewResponse` | Automatique + contrôle Make |
| T09 | Téléphone Tally `6xxxxxxxx` sans zéro initial | La ligne Google Sheets contient `06 xx xx xx xx` | Automatique + essai Make |
| T10 | Anti-doublon Tally interrompu par un `404` Apps Script / Google Drive temporaire | Trois reprises automatiques à cinq minutes d’intervalle ; après épuisement, l’exécution incomplète reste disponible pour une reprise manuelle | Automatique + essai Make |
| T11 | Création Tally interrompue après écriture backend, puis rejouée | `createMakeDemand` retrouve `TALLY-<submissionId>` ; aucune seconde ligne n'est créée et le flux peut reprendre | Backend + automatique + essai Make |
| T12 | Une soumission Tally reste en erreur puis une autre soumission valide arrive par webhook | La seconde est traitée immédiatement ; le déclencheur instantané et le scénario restent actifs malgré l'exécution incomplète | Automatique + essai Make |

## Frontend après traitement Make

| ID | Contrôle | Résultat attendu |
|---|---|---|
| F01 | Nouvelle ligne créée par chaque source | Canal et statut affichés avec les valeurs autorisées |
| F02 | Dates `11/07/2026`, `2028` et plage | Affichage français sans inversion |
| F03 | Lien Gmail | Ouverture avec le libellé correspondant au canal |
| F04 | Passage à `Événement confirmé` | Création ou mise à jour de l'événement Google Calendar |
| F05 | Retour à un statut non confirmé | Suppression de l'événement Calendar existant |
| F06 | Saisie manuelle avec téléphone déjà présent sur une demande active | Aucune création immédiate ; fenêtre listant les fiches candidates |
| F07 | Consultation d'une candidate depuis la fenêtre de rapprochement | Comparaison visible et formulaire manuel intégralement conservé |
| F08 | Enrichissement d'une candidate sélectionnée | Une seule ligne conservée, informations métier complétées, identifiant et champs techniques préservés |
| F09 | Choix `Créer quand même` | Confirmation explicite puis nouvelle ligne distincte |
| F10 | Deux créations concurrentes portant sur la même demande | Recherche et écriture sérialisées ; la seconde opération reçoit la candidate créée par la première |
| F11 | Message client rattaché à une demande, y compris une ancienne fiche sans `url_email_origine` | La fiche ouverte depuis `Messages reçus` permet d'ouvrir le fil et propose `Répondre` à côté de `Marquer comme traité` |
| F12 | Fiche ayant `07 69 89 37 45 / 06 65 30 18 12` | Les deux numéros sont affichés au format français et proposent chacun leur propre lien ou bouton `Appeler` |
| F13 | Fiche automatique au statut `À vérifier` | Icône `❓` visible dans la fiche, le pipeline et les menus de statut |
| F14 | Rattachement manuel d'une fiche automatique à une demande existante | Comparaison et conflits visibles, confirmation obligatoire, cible enrichie sans écrasement, messages conservés, source annotée et non supprimée |
| F15 | Même rattachement manuel rejoué | Aucun doublon de note ou de message ; résultat idempotent |
| F16 | Accueil connecté avec des messages OVH non lus | Compteur, numéro, date, transcription et classification apparaissent sans bloquer les autres données |
| F17 | Clic sur `Écouter` | Le MP3 est chargé à la demande et lisible dans le lecteur natif |
| F18 | Vocal rattaché exactement à une demande | Le bouton ouvre la bonne fiche ; un vocal sans association n'affiche aucun lien de demande |
| F19 | Clic sur `Écouter` avec audio Base64 standard, Base64URL sans remplissage, invalide ou lent dans Chrome ordinateur et Safari iPhone | Les variantes valides deviennent directement une source `data:` du lecteur natif intégré à la fenêtre, sans `atob` ni Blob JavaScript ; un contenu corrompu ou un délai anormal produit une erreur explicite et permet de réessayer |
| F20 | Vocal non associé puis choix manuel d'une fiche | La recherche permet de sélectionner la fiche, le rattachement est conservé et la fiche s'ouvre immédiatement |
| F21 | Clic sur `Marquer comme lu` | Le message disparaît de la carte après succès et reste consultable dans Gmail |
| F22 | Commandes de la fenêtre des vocaux : fermer, actualiser, rattacher, ouvrir le fil, tout voir dans Gmail et marquer comme lu | Chaque commande cible la bonne action ; les liens Gmail utilisent `/mail/u/0/#all/<identifiant>` et `/mail/u/0/#label/Historique_OVH`, sans erreur 404 liée au compte ou à l'ancien libellé |
| F23 | Fenêtre des vocaux sur ordinateur et mobile | Jusqu'à 980 px sur ordinateur, les quatre actions d'un message tiennent sur une ligne ; sur mobile, elles restent lisibles sur deux colonnes |
| F24 | Connexion, actualisation, retour sur l'application et passage d'une minute | La liste est rafraîchie sans doublon d'appel ; les cinq audios les plus récents sont préchargés successivement, partagés avec le clic `Écouter` et ne sont jamais marqués comme lus |
| F25 | Plusieurs lecteurs ouverts puis lancement d'un autre vocal | Le dernier vocal lancé joue seul ; les autres sont mis en pause à leur position courante, que le lancement provienne du bouton applicatif ou du lecteur natif |
| F26 | Plusieurs lecteurs ouverts, défilement jusqu'au dernier message puis actualisation silencieuse pendant une écoute | Le dernier bouton reste entièrement accessible ; la pastille et les données sont actualisées sans remplacer les lecteurs, sans perdre leur position et sans interrompre le vocal actif |
| F27 | Ouverture d'une session avec chargement principal lent | La pastille vocale affiche immédiatement un état de chargement puis son nombre, sans attendre la fin du chargement des demandes |
| F28 | Ligne au statut `À vérifier` dans `Messages reçus` | Le bouton `Rattacher à une demande` est affiché à côté de `Marquer comme traité` et ouvre directement la comparaison existante |
| F29 | Confirmation du rattachement depuis `Messages reçus` | La source est conservée et annotée, quitte la file des messages à traiter, et le message apparaît sur la destination sans écraser ses champs renseignés |
| F30 | `Marquer comme traité` sur une demande dont les e-mails sont classés `Historique_Email`, `Historique_Wix` ou `Historique_OVH` | Seuls les e-mails non lus `Historique_Email` de la demande passent en lu dans Gmail ; aucun libellé n'est ajouté ou retiré ; les autres messages gardent leur état ; un échec Gmail laisse la fiche traitée et affiche une notification |
| F31 | Facturation modifiée seule sur un événement confirmé ou terminé | Statut et Google Calendar inchangés ; la case `À encaisser` est recalculée |
| F32 | Événement passant en `Événement terminé` avec facturation vide ou déjà saisie | Vide : `À facturer` ; déjà saisie : valeur conservée |
| F33 | Fiche ouverte sur téléphone | Les quatre boutons du bas sont entièrement visibles |

## Procédure d'exécution

1. Exporter et conserver les scénarios Make actifs.
2. Importer les nouveaux blueprints comme scénarios distincts et désactivés.
3. Reconnecter les connexions Gmail, Sheets, OpenAI, Tally et Apps Script si Make le demande.
4. Exécuter chaque cas avec des données de test identifiables.
5. Vérifier simultanément l'historique Make, Gmail, Google Sheets et le dashboard.
6. N'activer le nouveau scénario qu'après validation de tous les cas critiques.
7. Conserver l'ancien scénario désactivé pendant la période de retour arrière.
