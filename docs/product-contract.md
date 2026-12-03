# Chez Papi - Contrat fonctionnel et contraintes techniques

Statut du document : brouillon à valider avec le client.

Objectif : ce document est la source de référence avant toute modification du dashboard, du backend Apps Script ou des blueprints Make. Toute correction doit préserver les comportements listés ici, ou expliciter la modification de contrat dans ce fichier.

## Principes généraux

- Une vraie demande client doit créer ou enrichir une seule ligne dans l'onglet `Demandes`.
- Un suivi client sur une demande existante ne doit pas créer de nouvelle ligne.
- Un email interne, un accusé automatique, une newsletter, une facture fournisseur ou un spam ne doit pas créer de demande.
- Une confirmation ou notification Planity provenant de `noreply@planity.com` ne doit créer ni demande ni relance. Elle est archivée par Gmail avec le libellé `Hors_Scope_Gmail`, sans application aux conversations existantes.
- Une invitation Mailinblack provenant de `invitations.mailinblack.com` ne doit créer ni demande ni relance, même dans un fil client connu. Elle reste visible pour authentification manuelle dans Gmail, sous `Authentification_À_traiter`, sans archivage ni marquage comme lu par l'automatisation.
- Make doit toujours archiver un message traité dans le bon libellé Gmail, sauf si une erreur volontairement remontée empêche le traitement.
- Un accusé optionnel ne doit jamais être placé avant l'archivage dans une même branche, car son filtre pourrait interrompre le flux.
- Les filtres Gmail ne doivent pas masquer les sources métier surveillées par Make.
- Les corrections doivent être testées contre les chemins Wix, Voxist, Email direct et Tally avant import.

## Sources et canaux autorisés

Canaux autorisés dans la base et le dashboard :

- `Téléphone`
- `Email`
- `Site Internet`
- `Réseaux sociaux`
- `Saisie manuelle`

Mapping attendu :

- Voxist -> `Téléphone`
- OVH Répondeur -> `Téléphone`
- Email direct -> `Email`
- Wix -> `Site Internet`
- Tally -> `Réseaux sociaux`
- Création dashboard -> `Saisie manuelle`

## Champs de base

La recherche globale de l'accueil porte sur toutes les demandes accessibles, tous statuts et toutes années confondus. Elle croise les champs métier, les coordonnées, les dates, les messages et les notes, sans modifier les données ni dépendre des filtres de l'historique. Les résultats ouvrent la fiche existante depuis l'accueil. Les détails du comportement sont définis dans `docs/frontend-functional-spec.md`, section 5.1.1.

Champs métier principaux :

- `id_demande`
- `date_reception`
- `canal`
- `nom_client`
- `telephone`
- `email_client`
- `type_evenement`
- `date_evenement`
- `heure_evenement`
- `nb_convives`
- `lieu_prestation`
- `budget_estime`
- `statut`
- `message_original`
- `url_email_origine`
- `notes`
- `url_dossier_drive`
- `facturation`
- `derniere_modification`

Champs techniques :

- `gmail_thread_id`
- `gmail_message_id`
- `wix_form_fingerprint`
- `dernier_email_recu_le`
- `dernier_message_client`
- `nb_relances_client`
- `relance_a_traiter`
- `en_attente_reponse_depuis`
- `make_operation_log` (journal technique interne des opérations Make déjà appliquées)

## Statuts autorisés

- `Nouvelle demande`
- `À vérifier`
- `À rappeler`
- `En attente de réponse`
- `Devis à préparer`
- `Devis envoyé`
- `Événement confirmé`
- `Événement terminé`
- `Perdu / Sans suite`
- `Refusé / Complet`

Lorsqu'une demande passe à `En attente de réponse`, le backend renseigne `en_attente_reponse_depuis`. Cette date est conservée tant que le statut ne quitte pas puis ne réintègre pas cet état ; elle sert au dashboard pour compter les jours sans réponse et signaler une relance à partir de sept jours.

`À vérifier` identifie une fiche qui demande une validation humaine, notamment lorsqu'un message qualifié comme suivi ne peut être rattaché à aucune demande existante et que le statut proposé par l'IA est absent ou invalide. Le frontend l'affiche avec un point d'interrogation visible.

## Facturation

Valeurs autorisées de `facturation` : vide, `Acompte reçu`, `À facturer`, `Facture envoyée`, `Payé`. Toute autre valeur est refusée.

- Le champ est indépendant du statut et tenu uniquement depuis le dashboard : un suivi Make ne le modifie jamais.
- Une écriture limitée à `facturation` ne consulte ni ne modifie Google Calendar.
- Le passage à `Événement terminé` inscrit `À facturer` si le champ est vide ; une valeur existante est conservée.

## Dates

Format canonique attendu pour `date_evenement` :

- Date complète : `JJ/MM/AAAA`
- Date saisie sans année : `JJ/MM`, normalisée avec l'année en cours
- Plage : `JJ/MM/AAAA au JJ/MM/AAAA`
- Année seule : `AAAA`
- Inconnu ou trop vague : `Inconnu / à compléter`

Contraintes :

- Ne jamais stocker `MM/DD/YYYY`.
- Ne jamais transformer une année seule en `01/01/AAAA`.
- Une date `JJ/MM` doit utiliser l'année en cours et être normalisée en `JJ/MM/AAAA`.
- Pour une demande de prestation, une date complète avec une année manifestement ancienne dont seul le chiffre des dizaines est erroné peut être corrigée vers l'année de réception ou l'année suivante : par exemple `2016` → `2026` et `2007` → `2027` pour une demande reçue en 2026. La date corrigée doit rester strictement future par rapport à la réception. Cette correction ne s'applique pas à une année seule, à une date au-delà de l'année suivante ou à un contexte historique explicite ; dans ces cas, la date est à compléter.
- Ne jamais laisser JavaScript convertir une date `JJ/MM` en une date de 2001.
- Le dashboard doit afficher les dates au format `JJ/MM/AAAA`.
- Le dashboard doit afficher une date `JJ/MM` avec l'année en cours.
- Les dates longues comme `du 26/08/2026 au 27/08/2026` doivent être stockées `26/08/2026 au 27/08/2026`.
- Les années seules doivent rester visibles dans le dashboard mais ne doivent pas créer d'événement calendrier.
- Les dates saisies sans année participent au tri et au calendrier avec l'année en cours.

## Google Calendar

- Une demande ne doit créer un événement Google Calendar que lorsque son statut devient `Événement confirmé`.
- Cette règle s'applique à tous les canaux : Téléphone, Email, Site Internet, Réseaux sociaux et Saisie manuelle.
- La création initiale d'une demande avec un autre statut ne doit pas créer d'événement calendrier.
- Un changement de statut entre deux états non confirmés ne doit pas consulter Google Calendar.
- Une écriture limitée à `relance_a_traiter` ne doit ni consulter ni modifier Google Calendar, quel que soit le statut de la demande.
- Lorsqu'un suivi applique un enrichissement autorisé sur un champ utilisé par Calendar (nom, type, date, heure, convives, lieu ou statut), le backend resynchronise la fiche ; une simple relance technique ne le fait pas.

## Types d'événement

Valeurs attendues :

- `Mariage`
- `Baptême`
- `Anniversaire`
- `Entreprise`
- `Autres`

Règles :

- `Entreprise` couvre les entreprises, mairies, collectivités, associations, institutions, événements professionnels, cocktails avant concert, cafés d'accueil, séminaires, repas internes.
- Une demande de particuliers pour les 18 ans, anniversaire enfant/adulte ou événement familial doit être `Anniversaire` si le contexte est clair.
- Si le type n'est pas identifiable avec certitude, `type_evenement` reste vide. `Autres` n'est jamais utilisé comme valeur par défaut.

## Make - contrat de routage global

Blueprint principal : `make/Integration Email - Wix - Voxist.blueprint.json`.
Le nom du blueprint ne doit pas être modifié, la gestion des versions est gérée par Make.

Déclencheur : Gmail nouveaux emails.

Étape commune :

- Le déclencheur Gmail exclut `from:invitations.mailinblack.com`. Un second garde-fou avant le module `60` écarte le domaine exact de l'expéditeur, normalisé en minuscules, avant tout appel backend et toutes les routes commerciales. Une invitation arrêtée ici reste en boîte de réception ; son libellé est appliqué par Gmail. Cette exclusion vaut pour les fils nouveaux comme connus et ne filtre pas les réponses clientes qui citent Mailinblack dans leur corps.
- Module `60` appelle le backend `checkDuplicate` avec `source_email`, `gmail_message_id` et `gmail_thread_id` ; le backend construit l'identifiant métier préfixé.
- Le backend répond avec `count`.
- `count = 0` signifie nouveau message non connu.
- Pour les e-mails directs, un fil Gmail déjà connu ne compte comme doublon que si l'adresse expéditeur correspond exactement à l'adresse de la demande. Un fil seul n'est jamais une identité client.
- Les expéditeurs transactionnels `@…brevosend.com` sont exclus avant toute création ou mise à jour et classés dans `Hors_Scope_Make`.
- Le backend exclut aussi les notifications de facturation `@…notif.facture.net` et les bons de commande Ariba `ordersender-prod@ansmtp.ariba.com` : aucun rattachement ni fiche de contrôle. Les filtres Gmail 9 et 10 (`docs/gmail-filters.md`) les archivent dans `Hors_Scope_Gmail` avant le déclencheur Make ; si l'un d'eux atteint malgré tout Make, il n'est pas archivé comme traité et reste visible dans la boîte de réception.
- Exception importante : pour Wix, Voxist et OVH, `checkDuplicate` ne doit vérifier que l'identifiant préfixé construit avec `gmail_message_id`, jamais `gmail_thread_id`. Gmail peut regrouper plusieurs formulaires Wix distincts ou plusieurs messages vocaux dans un même fil.

Contrainte critique :

- Une source métier ne doit jamais être uniquement exclue d'une route sans disposer d'une route de secours.
- Si une route source est bloquée par `count > 0`, il doit exister un comportement explicite : archiver comme déjà traité, mettre à jour une demande existante, ou signaler une anomalie.
- Une mise à jour de suivi peut compléter un champ métier vide. Elle ne remplace jamais une valeur métier existante, notamment le nom, les coordonnées, le type, la date, l'heure, les convives, le lieu, le budget, le statut, le message initial ou les notes, sauf si le message récent formule explicitement la modification de ce champ. Le backend applique cette protection même si l'analyse IA transmet une autre valeur et journalise, avec leurs valeurs avant/après ou proposée, les champs appliqués ou refusés. Les routes vocales conservent leur exception documentée pour le numéro appelant fiable.
- Un suivi n'est archivé comme traité qu'après confirmation backend d'un rattachement ou d'une création de secours. Pour Email direct, une ambiguïté crée une fiche de contrôle dans `Messages reçus` avant l'archivage ; les routes vocales conservent leurs règles spécifiques de résolution humaine.
- Tout texte libre interpolé dans un corps JSON brut Make doit être protégé avec `escapeJSON` afin de préserver les retours à la ligne, guillemets et antislashs sans produire un JSON invalide.
- Lorsqu'une création Make passe par le backend, elle utilise l'action `createMakeDemand`. Les écritures directes encore conservées pour Email direct restent l'exception transitoire documentée dans les décisions issues de l'audit et doivent appliquer elles-mêmes les normalisations nécessaires.

## Make - Wix

Source :

- `fromEmail = notifications@wix-forms.com`
- Le corps contient les champs du formulaire, notamment `Nom / Prénom`.

Comportement attendu :

- Nouveau formulaire qualifié -> création d'une demande `WIX-<gmail_message_id>`.
- Canal -> `Site Internet`.
- Statut -> `Nouvelle demande`.
- Label Gmail -> `Historique_Wix`.
- Accusé de réception envoyé au client uniquement lors d'une création réelle.
- Deux formulaires Wix identiques à quelques minutes d'intervalle avec même `nom_client + email_client + date_evenement + telephone` doivent fusionner.
- La fusion Wix doit enrichir la première ligne si le second message est plus complet, sans envoyer un deuxième accusé.
- Lorsqu'un formulaire Wix arrive après une demande active d'un autre canal et qu'il existe une unique ligne avec le même téléphone normalisé et la même date d'événement, il doit enrichir cette première ligne au lieu d'en créer une autre. L'identifiant, la date de réception, le canal et le statut de la première ligne sont conservés ; Wix remplace les coordonnées et détails métier non techniques par ses données, et son lien Gmail devient le seul lien conservé.
- Les doublons Wix déjà présents peuvent être résorbés par l'opération backend `mergeWixDuplicateDemand` uniquement si les deux dossiers actifs ont le même téléphone normalisé et la même date d'événement. Elle enrichit le dossier principal depuis Wix puis supprime le doublon Wix.

Contrainte anti-régression :

- Une réponse client dans un fil Wix doit enrichir la demande existante lorsqu'elle est retrouvée.
- Si aucune demande Wix ne correspond, une fiche `GMAIL-<gmail_thread_id>` au statut `À vérifier` est créée avec le message reçu, sans accusé automatique.
- La réponse n'est archivée dans `Historique_Wix` qu'après confirmation du rattachement ou de cette création de secours.

## Make - Voxist

Source :

- `fromEmail = message@voxist.com`
- Le corps contient `VOXIST` ou une structure de message vocal.

Comportement attendu :

- Message vocal qualifié traiteur -> création d'une demande `VOXIST-<gmail_message_id>`.
- Canal -> `Téléphone`.
- Statut -> `Nouvelle demande`.
- Label Gmail -> `Historique_Voxist`.
- Aucun accusé email automatique.
- Le téléphone doit prioriser le numéro appelant détecté par l'email Voxist si la transcription donne un numéro incohérent.
- Les numéros de téléphone reçus par le backend sont enregistrés au format français lisible `06 00 00 00 00` lorsqu'ils sont valides. Plusieurs numéros valides sont conservés et séparés par ` / `. Cette normalisation intervient à l'écriture uniquement et ne déclenche aucune réécriture lors de la consultation.
- Si l'appelant n'énonce aucun nom ou prénom, `nom_client` doit être `Inconnu / à compléter`. Le type d'événement ou le motif de l'appel ne doit jamais être utilisé comme nom client.
- Avant toute création Voxist, un appel contenant une date peut être rattaché à une unique demande active, y compris d'origine Wix, lorsque les indices disponibles (nom, téléphone, lieu, date, convives, type ou statut) convergent. En dernier recours, une date de prestation unique parmi les demandes actives suffit uniquement pour cette route Voxist explicite. Une ambiguïté ne crée ni ne modifie aucune ligne ; une absence de candidate poursuit la route de création correspondant à la qualification obtenue.
- Un rattachement Voxist conserve le statut commercial de la demande, enregistre la transcription comme `dernier_message_client`, remplace le téléphone par le numéro appelant exploitable et positionne `relance_a_traiter = TRUE`.
- Lorsqu'un unique dossier actif porte le même numéro normalisé, Voxist le rattache directement avant d'évaluer le nom ou la date. Le nom retranscrit est alors secondaire ; si plusieurs dossiers actifs partagent ce numéro, aucun rattachement ni création automatique n'est effectué.
- Sur le parcours de retranscription audio, une qualification IA contradictoire (`is_demande = false`, mais `statut = À rappeler`, `archive_label = Historique_Voxist` et `resume_court` renseigné) est considérée comme une relance cohérente : la recherche par numéro appelant reste autorisée. En revanche, un bruit blanc, un silence, un audio inexploitable ou une sortie explicitement `Hors_Scope_Make` ne doit jamais atteindre le module de rapprochement sur la seule présence du numéro appelant.
- Une relance cohérente non rattachée à un dossier unique crée une fiche `À vérifier`, puis l'e-mail est archivé dans `Historique_Voxist`. Le module de création ne doit pas écraser ce statut par `Nouvelle demande`.
- Lorsqu'un vocal Voxist nouveau porte le même téléphone normalisé et la même date d'événement qu'un unique dossier actif, il enrichit ce dossier au lieu de créer une ligne. Le statut commercial et les informations déjà structurées sont conservés ; la nouvelle transcription est enregistrée comme dernier message client et déclenche une relance à traiter. Si plusieurs dossiers correspondent, aucune fusion automatique n'est effectuée.
- Les doublons Voxist historiques peuvent être résorbés uniquement par l'opération backend `mergeVoxistDuplicateDemand`, lorsque deux dossiers actifs ont le même téléphone normalisé et la même date d'événement. Le dossier choisi comme principal est conservé, les champs manquants sont complétés et la transcription de l'autre vocal est conservée dans les notes avant suppression du doublon.
- Le parcours de retranscription audio effectue une seule extraction structurée après Whisper. Il ne doit pas conserver une préqualification IA séparée qui produit la même structure métier.
- Si le JSON de cette extraction est invalide ou tronqué, Make effectue une seule nouvelle extraction depuis la transcription originale avec une sortie plus courte. Si cette reprise échoue également, l'exécution reste incomplète : aucune demande n'est créée ou modifiée et l'email n'est pas archivé.

Critères de vraie demande Voxist :

- demande de devis, renseignements, prestations, formules, formules à la carte ;
- événement, mariage, baptême, anniversaire, buffet, cocktail, repas, réception ;
- nombre de personnes, convives, invités ;
- date ou période, même si l'année est absente. Prendre l'année en cours si non précisée ou mal interprétée.
- une relance cohérente concernant un événement déjà évoqué, par exemple un rappel au sujet d'un apéro et une demande d'être recontacté.

Cas de référence :

- `prendre des renseignements sur vos prestations`, `formules à la carte`, `quarantaine de personnes`, `18 ans de mon fils`, `12 septembre` doit créer une demande `Téléphone`, type `Anniversaire`, statut `Nouvelle demande`.
- Une demande de disponibilité pour les `20 ans de ma fille`, avec `apéro dînatoire`, `30 personnes` et une date comme le `15 août`, doit créer une demande `Téléphone`, type `Anniversaire`, statut `Nouvelle demande`, même si les mots `anniversaire`, `traiteur` et `devis` ne sont pas prononcés.
- Reçu le `01/09/2026`, le message « Cécile rappelle concernant l'apéro du 3 octobre et souhaite être recontactée demain » doit produire `date_evenement = 03/10/2026`. Sans dossier unique correspondant, il crée une fiche `À vérifier` dans `Historique_Voxist`.

Contrainte anti-régression :

- Voxist ne doit jamais passer dans la route relance email, ni nouvel email, ni Wix.
- Voxist ne doit jamais être classé `Hors_Scope_Make` s'il contient des indices traiteur ou événementiels.
- Si `checkDuplicate` renvoie `count > 0` pour un message Voxist, cela doit signifier que le même `VOXIST-<gmail_message_id>` existe déjà. Cela ne doit pas arriver seulement parce que le `gmail_thread_id` existe déjà.
- Une erreur JSON Voxist ne doit jamais être corrigée heuristiquement ni relancée en boucle sur la même sortie tronquée.

## Make - OVH Répondeur

Source :

- `fromEmail = no-reply@ovh.fr` ;
- l'objet contient `Message vocal du` ou le corps contient `Vous avez reçu un message vocal provenant du numéro` ;
- les autres notifications OVH ne sont jamais considérées comme des messages vocaux.
- OVH doit envoyer la notification au compte surveillé par le module Gmail Make, actuellement `demande.chezpapimaisongourmande@gmail.com`.

Comportement attendu :

- La route OVH est isolée derrière son propre appel `checkDuplicate` et ne dépend pas du résultat anti-doublon général basé sur le fil Gmail.
- L'identifiant technique reste volontairement `VOXIST-<gmail_message_id>`. Ce préfixe historique désigne le pipeline téléphonique et permet de réutiliser l'idempotence par message ainsi que la fusion téléphone + date déjà éprouvée. La source extraite par l'IA reste `OVH` et le canal reste `Téléphone`.
- Le numéro appelant est extrait de la formule `provenant du numéro`, avec prise en charge de `33`, `+33`, `0033` et des numéros français commençant par `0`.
- Lorsqu'une pièce jointe audio est présente, elle est systématiquement téléchargée et transcrite par OpenAI : la transcription native d'OVH n'est jamais utilisée pour qualifier le message, même si elle paraît exploitable.
- Sans pièce jointe audio, la transcription OVH du corps sert uniquement de solution de secours et suit la même extraction structurée et les mêmes règles de qualification métier que Voxist.
- Les rattachements existants priorisent le numéro appelant, puis les indices nom, date, lieu, convives et type d'événement, avec refus explicite des rapprochements ambigus.
- Une création OVH utilise `Téléphone`, n'envoie aucun accusé et conserve les mêmes règles de statut, de date, de nom inconnu, de relance et de reprise JSON que Voxist.
- Les messages OVH métier traités ou déjà connus sont classés dans `Historique_OVH`. Make appelle l'action backend `archiveOvhVoicemail`, qui ajoute ce libellé, retire `INBOX` et conserve `UNREAD`.
- Un message personnel, vide, silencieux ou hors périmètre est envoyé vers `Hors_Scope_Make` sans création de demande. Tant qu'il reste non lu, le backend le retourne aussi au dashboard comme vocal personnel ; ce libellé le catégorise sans le masquer.
- Un message déjà traité est archivé explicitement sans seconde écriture.

Contraintes anti-régression :

- `no-reply@ovh.fr` est exclu des routes Email direct et relance email.
- Les routes Voxist, Wix, Email direct et Tally restent structurellement inchangées, à l'exception des exclusions explicites nécessaires pour empêcher OVH d'entrer dans Email direct.
- La qualification OVH reste assurée dans le blueprint Make. Le backend Apps Script ajoute `Historique_OVH` à la demande de Make, puis l'utilise pour la consultation authentifiée depuis le dashboard, la lecture de l'audio et le marquage comme lu.
- Le scénario OVH ne doit être importé et activé qu'après un `Run once` concluant avec un vrai e-mail OVH et sa pièce jointe.

Consultation depuis le dashboard :

- La boîte source est exclusivement `demande.chezpapimaisongourmande@gmail.com`. Le backend vérifie le profil Gmail effectif et refuse une autre boîte, notamment un compte personnel.
- Le dashboard affiche les messages `Historique_OVH` encore marqués `UNREAD`, ainsi que les vocaux OVH non lus encore dans la boîte de réception et en attente d’analyse automatique. Il vérifie à nouveau leur expéditeur et leur objet ou corps avant de les exposer.
- Un vocal en attente affiche la prochaine heure d’analyse automatique, calculée selon les passages planifiés à 6 h, 12 h, 16 h et 21 h, heure de Paris. L’interface ne cite jamais l’outil d’automatisation.
- Gmail reste l'historique complet. Hormis l’action confirmée `Supprimer` qui place un vocal visible dans la corbeille, le dashboard ne supprime, ne déplace et ne modifie aucun libellé métier ; l'action explicite `Marquer comme lu` retire seulement le libellé système `UNREAD`. `Marquer comme traité` sur un message client ne modifie jamais un vocal OVH.
- Chaque `Marquer comme lu` ou `Supprimer` d'un vocal depuis le dashboard ajoute une ligne à l'onglet `Journal_vocaux` du Google Sheet : date de l'action, action, identifiant de connexion, appelant, date de réception du vocal et identifiant Gmail. L'onglet est créé automatiquement en dernière position à la première action. Gmail ne conserve pas l'auteur d'un passage en lu : un vocal ouvert directement dans Gmail n'apparaît donc pas dans ce journal. Une erreur d'écriture du journal n'empêche jamais l'action.
- L'audio joint est préparé à l'avance pour les cinq vocaux non lus les plus récents, successivement et sans les marquer comme lus ; les suivants sont chargés à la demande. Un seul vocal joue à la fois : le dernier lancé met les autres en pause en conservant leur position. Le backend récupère directement les octets de la pièce jointe avec GmailApp puis produit un Base64 standard, sans décoder la chaîne Base64URL de l'API Gmail ; le frontend le confie directement au lecteur natif sous forme de source `data:`. L'audio n'est jamais conservé au-delà de la session de page.
- La transcription native visible dans Gmail est affichée dans le dashboard lorsqu'elle est exploitable. Le backend compare les variantes MIME texte et HTML et, si le service avancé ne fournit que l'aperçu tronqué, relit le corps complet via GmailApp afin de ne pas perdre la transcription. Il retire ensuite les horodatages et l'avertissement OVH. Cette transcription n'est pas utilisée pour la qualification métier Make lorsque l'audio est disponible.
- Seul le rattachement exact à une ligne identifie une `Demande traiteur` dans le dashboard. Un message simplement archivé dans `Historique_OVH` sans fiche associée est présenté comme `Personnel / hors activité`, ce qui évite de transformer les appels d'essai ou techniques en demandes commerciales.
- Le rattachement à une demande utilise `gmail_message_id`, `VOXIST-<gmail_message_id>` ou le journal idempotent Make. Un rapprochement approximatif n'est jamais effectué par l'interface.
- Un vocal encore en attente d’analyse automatique est seulement consultable, écoutable, ouvrable dans Gmail, marquable comme lu ou supprimable ; il ne peut pas être rattaché manuellement. Après son traitement, un vocal professionnel non rapproché automatiquement peut être rattaché explicitement à une fiche existante. Le backend inscrit cette association dans le journal idempotent sans remplacer le `gmail_message_id` déjà conservé sur la fiche, puis l'interface ouvre immédiatement la demande rattachée.
- L’action explicite `Supprimer` est disponible sur tous les vocaux visibles : elle les place dans la corbeille Gmail et les retire immédiatement du dashboard. Lorsqu’il était encore en attente, il est aussi exclu de l’analyse automatique pendant 35 jours, afin qu’une restauration manuelle depuis la corbeille ne relance pas l’analyse. Une confirmation est obligatoire avant l’action.
- Make archive les messages en retirant `INBOX`, mais doit conserver leur état non lu afin qu'ils restent visibles dans cette interface jusqu'à l'action de l'utilisatrice.

## Make - Email direct

Source :

- Emails entrants hors Wix, hors Voxist, hors boîtes internes.

Comportement attendu :

- Nouvelle demande claire -> création d'une demande `GMAIL-<gmail_thread_id>` ou `GMAIL-<gmail_message_id>` selon l'anti-doublon.
- Canal -> `Email`.
- Label Gmail -> `Historique_Email`.
- Accusé de réception envoyé en réponse au client pour une vraie nouvelle demande.
- Newsletter, fournisseur, facture, spam et e-mail transactionnel -> `Hors_Scope_Make`. Mais normalement ça doit être filtré avant par Gmail.
- Tous les emails directs, y compris ceux d'un fil déjà connu, passent par une analyse de rôle avant toute écriture métier. Les anciennes routes déterministes de fil connu et de sujet `DEVIS VALIDE` restent dans le blueprint comme retour arrière, mais sont désactivées.
- L'analyse distingue `nouvelle_demande`, `suivi_client`, `fournisseur_sous_traitant`, `administratif_bancaire`, `notification_automatique` et `incertain`. Elle décide sur le message récent ; les signatures, transferts et historiques cités ne peuvent pas déclencher seuls une création, un suivi ou une modification.
- Une notification de réaction Outlook ou Exchange est `notification_automatique`, même si elle recopie un ancien échange client. Elle ne crée ni demande ni relance et ne remplace jamais le dernier message client.
- Un résultat `incertain` crée une fiche de contrôle au statut `À vérifier`, visible dans `Messages reçus`, sans modifier une demande existante et sans accusé automatique.
- Exceptions : le message est rattaché malgré le rôle `incertain` s'il arrive dans le même fil Gmail qu'une unique demande active portant exactement l'adresse de l'expéditeur, ou, hors de ce fil, si une seule demande porte exactement cette adresse (demande active lorsque le message ne donne pas de date de prestation, demande de la même date sinon). La réponse d'un client à une demande Wix arrive en effet toujours dans un autre fil que la notification Wix. Le fil seul ne suffit jamais ; plusieurs demandes pour la même adresse ou une date différente produisent une fiche de contrôle.

Vraies demandes :

- demande de devis, disponibilité, prestation, buffet, cocktail, repas, mariage, anniversaire, entreprise ;
- demande de formules ou tarifs pour vérifier un budget ;
- demande mairie/collectivité/institution avec pièces salées/sucrées, cocktail, réception, avant concert.

Relances et suivis :

- Les réponses clientes conservent souvent l'objet de l'accusé automatique. Le déclencheur Gmail ne doit donc jamais exclure les objets `Votre demande chez Chez Papi Maison Gourmande` ou `Chez Papi Maison Gourmande - Accusé` ; la prévention des boucles repose sur l'exclusion des expéditeurs internes.
- Une modification de devis existant ne crée pas une nouvelle ligne et ne déclenche pas d'accusé automatique.
- Une validation de devis ne crée pas une nouvelle ligne et ne déclenche pas d'accusé automatique.
- Un bon de commande, une commande validée ou un document confirmant un devis est un suivi seulement lorsque le message récent permet d'identifier clairement le client et la prestation. Il est rattaché automatiquement uniquement s'il existe une seule demande correspondante. Sinon, une fiche de contrôle `À vérifier` est créée dans `Messages reçus`, sans modifier les candidates.
- Une réponse à un sujet `Re: Devis`, `TR: Devis`, `Fwd: Devis` n'est une relance que si le dernier message parle du devis existant : nouveau devis, devis actualisé, budget par personne, modification, validation, nouvelle version.
- Une nouvelle demande dans un ancien fil reste une nouvelle demande si elle concerne une nouvelle date, un nouveau lieu, un nouveau type de prestation ou un nouvel événement.
- Une réponse courte qui accepte ou précise un créneau de rappel, sans redonner la date de prestation, est un suivi. Elle est rattachée lorsqu’une seule demande active possède exactement la même adresse email. Si aucune candidate unique n'existe, le filet de sécurité décrit ci-dessous crée une fiche de contrôle à vérifier.
- Un message indiquant explicitement qu'il relance un précédent email resté sans réponse est un suivi, même sans date ni rappel du besoin. Il doit emprunter la route de rapprochement et être rattaché à une demande active unique par email exact ou nom complet normalisé. Une absence ou une ambiguïté déclenche la fiche de contrôle, sans modification partielle.
- Les formulations `Merci pour vos propositions` et `modifier certaines pièces` sont des indices déterministes de suivi commercial. Elles doivent emprunter la route de rattachement même si l’IA retourne à tort `is_followup=false`, et elles sont interdites dans la route de création Email.
- Une réponse indiquant avoir choisi un autre prestataire après réception d’un devis est un suivi commercial, y compris si l’IA la classe à tort hors périmètre. Elle est rattachée seulement à une unique demande active identifiée par l’adresse email ou par le nom normalisé, indépendant de l’ordre prénom/nom ; un nom complet exact suffit pour un suivi si la candidate est unique. L’adresse de l’expéditeur complète une fiche sans email mais ne remplace jamais une adresse déjà enregistrée.
- Une réponse rattachée à une demande existante renseigne `dernier_email_recu_le`, `dernier_message_client`, incrémente `nb_relances_client`, positionne `relance_a_traiter = TRUE` et conserve une `url_email_origine` ouvrant le fil Gmail.
- Le frontend présente ces réponses dans le regroupement transversal `Messages reçus`, sans modifier automatiquement le statut commercial de la demande.
- Une étoile signale les demandes ayant un message à traiter. L'action explicite `Marquer comme traité` positionne `relance_a_traiter = FALSE` ; un échange ultérieur le réactive.
- `Marquer comme traité` passe aussi en lu, dans `demande.chezpapimaisongourmande@gmail.com`, les e-mails de la demande (`gmail_message_id` et messages du journal `make_operation_log`) qui portent le libellé `Historique_Email`. Seul le libellé système `UNREAD` est retiré. Les messages `Historique_Wix`, `Historique_Voxist`, les vocaux OVH et tout message sans `Historique_Email` gardent leur état Gmail. Un échec Gmail n'annule pas le traitement de la fiche : il est signalé par une notification.
- Cette action est disponible dans la fiche et directement dans la fenêtre `Messages reçus`, où le dernier message enregistré est affiché intégralement dans une zone défilante. Après confirmation serveur, l'indicateur et le compteur sont actualisés sans rouvrir une fiche ni réinitialiser ses saisies, même si l'utilisateur a enregistré, fermé ou changé de fiche pendant l'attente. Un échec conserve le message à traiter et permet une nouvelle tentative.

Filet de sécurité des suivis Email sans dossier :

- lorsque `updateExistingDemandFollowup` ne trouve aucune candidate, trouve plusieurs candidates ou reçoit un rôle `incertain` sans concordance fil Gmail + email ni adresse exacte d'une seule demande, le module 81 demande au backend de créer une fiche de contrôle `GMAIL-<gmail_message_id>` ; cet identifiant par message évite toute collision avec une demande déjà liée au fil ;
- la création est idempotente, reprend les informations extraites par l'IA, ajoute dans les notes qu'elle est automatique, conserve le message comme `dernier_message_client` et positionne `relance_a_traiter = TRUE` ;
- le statut est toujours `À vérifier` ;
- le message est ensuite archivé dans `Historique_Email` et la fiche apparaît dans `Messages reçus`, même si son statut la place par ailleurs dans l'historique ;
- aucune candidate existante n'est modifiée lorsque le rôle ou le rapprochement n'est pas certain ;
- aucun accusé automatique n'est envoyé pour cette création de secours.

Le frontend permet de rattacher manuellement une fiche source à une demande de destination. La comparaison des champs et les conflits sont montrés avant confirmation. Les champs déjà renseignés sur la destination sont prioritaires ; les messages, notes et champs manquants de la source sont transférés sans duplication. La fiche source est conservée et annotée ; sa suppression éventuelle reste une action séparée avec confirmation explicite.

## Make - Tally

Blueprint : `make/Integration Tally.blueprint.json`.
Le nom du blueprint ne doit pas être modifié, la gestion des versions est gérée par Make.

Comportement attendu :

- Déclencheur webhook instantané `tally:watchNewResponse`, limité au formulaire Tally de production `formId = Gx52AQ`. Aucun contrôle planifié périodique ne doit être activé.
- Anti-doublon via backend `checkDuplicate`.
- Création `TALLY-<submissionId>`.
- Canal -> `Réseaux sociaux`.
- Création via l'action backend idempotente `createMakeDemand`, sous verrou, afin qu'une reprise de `TALLY-<submissionId>` ne puisse pas ajouter une seconde ligne.
- Téléphone normalisé au format français lisible avant l'écriture backend.
- Accusé Tally propre après création.

Contrainte :

- Le module anti-doublon ne doit pas relire Google Sheets directement via Make, pour éviter les quotas Sheets API.
- Une réponse anti-doublon sans champ `count` exploitable doit produire une erreur visible et ne doit créer ni ligne ni accusé.
- Une erreur HTTP du module anti-doublon doit déclencher trois reprises automatiques espacées de cinq minutes. Si elles échouent, l’exécution incomplète doit rester disponible pour une reprise manuelle.
- Une erreur HTTP lors de la création backend doit suivre la même politique. Les demandes suivantes ne doivent pas attendre sa résolution.
- Les scénarios Make ne traitent pas les données dans un ordre bloquant : une exécution incomplète est isolée pendant que les demandes suivantes continuent.
- Après import du blueprint dans un nouveau scénario, un webhook Tally doit être créé ou sélectionné dans le premier module et le scénario doit afficher une exécution immédiate à l'arrivée des données, jamais une planification toutes les 15 minutes.

## Backend Apps Script

Fichier : `apps-script/code.gs`.

Actions dashboard avec authentification utilisateur :

- `list` / `getAll`
- `add`
- `update`
- `delete`
- `listVoicemails`
- `getVoicemailAudio`
- `markVoicemailRead`
- `trashVoicemail`

Actions Make avec `make_token` :

- `checkDuplicate`
- `upsertWixDemand`
- `updateThreadFollowup`
- `updateWixFollowup`
- `updateExistingDemandFollowup`
- `createMakeDemand`

Contraintes backend :

- `checkDuplicate` est la source commune d'anti-doublon pour Make.
- Tous les modules HTTP Make qui appellent Apps Script doivent avoir `Follow redirect` activé. Sinon Make reçoit seulement une réponse Google `302 Moved Temporarily` au lieu du JSON backend, et les champs comme `count` deviennent inexploitables.
- Les réponses de succès Apps Script sont toutes enveloppées sous `data` (`{ ok: true, data: { … } }`). Dans Make, un champ métier du module HTTP se référence donc avec deux niveaux `data`, par exemple `{{60.data.data.count}}` ou `{{81.data.data.updated}}`.
- Chaque appel HTTP critique du blueprint principal vers Apps Script (`60`, `43`, `80`, `81`, `84`, `85`, `94`, `102`, `62` et `15`) impose un délai maximal de 15 secondes. Une erreur rencontrée pendant une action signée avec le `make_token`, ou un appel redirigé à tort vers `doGet`, retarde volontairement sa réponse backend de 20 secondes. Make déclenche ainsi son gestionnaire Retry sur le module HTTP lui-même, crée une exécution incomplète et effectue ses trois reprises. Cette convention contourne le statut HTTP 200 imposé par Apps Script même pour une exception non gérée. Les appels dashboard ne sont pas retardés et conservent leurs réponses JSON `{ ok: false, error: … }`.
- Avant ce délai volontaire, le backend enregistre dans les journaux Apps Script l’action Make et la cause de toute exception ; Make ne montre sinon qu’un dépassement de délai. L’anti-doublon effectue uniquement une lecture groupée du tableur et ne peut pas modifier son schéma.
- `upsertWixDemand` doit créer ou fusionner les doublons Wix rapprochés.
- Les écritures Make doivent être idempotentes par `gmail_message_id` : après une écriture réussie dont la réponse HTTP est perdue, la reprise doit renvoyer le résultat initial sans ré-incrémenter `nb_relances_client`.
- `upsertWixDemand` doit mémoriser le résultat d'un message Wix déjà appliqué afin qu'une reprise poursuive l'archivage et l'accusé attendus sans créer de seconde ligne.
- `updateThreadFollowup` exige l'adresse expéditeur exacte avant d'utiliser `gmail_thread_id` ; le fil est un indice technique, jamais une identité client.
- `updateWixFollowup` exige également cette adresse exacte pour un rattachement par fil, puis recherche le dernier `WIX-` par email exact.
- `updateExistingDemandFollowup` crée une fiche de contrôle uniquement avec les options explicites `create_if_not_found`, `create_if_ambiguous` ou `force_review_card`. La dernière interdit tout rapprochement automatique pour un rôle `incertain`, sauf concordance exacte fil Gmail + email avec une unique demande active, ou adresse exacte portée par une seule demande (active sans date transmise, de la même date sinon ; `matched_by = email_client_unique`). À défaut de demande active, une unique demande close (par exemple `Événement terminé`) du même fil et de la même adresse reçoit le message : un remerciement ou un échange de facture après la prestation complète ce dossier, conserve son statut et apparaît dans `Messages reçus`, sans fiche de contrôle en double.
- `mergeDemandRecords` rattache manuellement une fiche source à une cible sans supprimer la source et rejoue sans dupliquer les notes.
- `updateExistingDemandFollowup` rattache d'abord par fil Gmail + email exact (`gmail_thread_id` transmis dans `match` ou `fields`), puis par email+date, puis nom+date si l'email manque. Sans date de prestation, il accepte uniquement une correspondance exacte et unique sur l’email parmi les demandes actives.
- En dernier recours, `updateExistingDemandFollowup` compare les indices (email, téléphone, date, nom, convives, lieu). Lorsque l'expéditeur et la demande ont chacun une adresse email et qu'elles diffèrent, seul un nom complet identique (au moins deux mots, ordre indifférent) reste recevable : un mot du nom en commun, souvent un prénom, ne suffit jamais. Le message crée alors une fiche de contrôle `À vérifier`. La recherche de doublons de la saisie manuelle, qui ne fait que proposer des candidates, garde des critères larges.
- Dans tous les rapprochements de suivi, une fiche source déjà rattachée manuellement (note `Rattachée manuellement à …` sans note `Rattachement manuel depuis …`) n'est plus candidate ; une demande qui a reçu un rattachement reste toujours une destination valide. `mergeDemandRecords` ne recopie pas dans la destination l'annotation `Rattachée manuellement à …` de la source. Lorsque plusieurs candidates subsistent et qu'une seule n'est pas au statut `À vérifier`, celle-ci est retenue : une fiche de contrôle ne rend jamais ambigu le rattachement à la vraie demande. `updateThreadFollowup` applique la même règle aux fiches partageant le fil.
- Une valeur de date sans chiffre ni lettre (reste de formule Make comme `\`) ou `null` est traitée comme une date vide ; un `budget_estime` réduit à `\`, à des guillemets ou à `null` est enregistré vide.
- Si ces critères exacts échouent, `updateExistingDemandFollowup` peut utiliser le même rapprochement prudent que la saisie manuelle : téléphone ou email exact, ou combinaison forte et unique entre nom, date, convives, type, lieu et statut. Pour Email direct, une correspondance absente ou ambiguë produit une fiche de contrôle distincte ; pour les routes vocales, les règles spécifiques restent inchangées.
- L'option Make `allow_unique_active_event_date` est réservée aux parcours de messagerie vocale Voxist et OVH : après les rapprochements habituels, elle autorise seulement une demande active unique partageant la même date de prestation.
- La nouvelle interface appelle l'action dashboard `add` avec l'option `check_duplicates`. Le backend recherche alors les demandes actives similaires sous le même verrou que l'écriture ; sans décision explicite, il retourne les candidates et ne crée rien. Il accepte ensuite soit l'enrichissement d'un `id_demande` choisi, soit une création forcée confirmée par l'utilisatrice. Un ancien frontend qui n'envoie pas cette option conserve temporairement le comportement historique de création, afin que le déploiement backend reste compatible pendant la publication GitHub Pages.
- L'enrichissement manuel conserve l'identifiant, la date de réception, le canal et tous les champs techniques de la fiche choisie. Les champs non vides de la saisie complètent la fiche ; le statut `Nouvelle demande` par défaut ne rétrograde pas un dossier déjà avancé.
- Le backend normalise les canaux autorisés.
- Le backend normalise `date_evenement`.
- Le backend force `date_evenement` en texte pour éviter les conversions Google Sheets.
- Le backend force les lignes Google Sheets à 20 px et coupe le retour à la ligne automatique pour éviter les lignes très hautes.
- La lecture des demandes ne doit jamais reformater toute la feuille ni effectuer d'écriture hors ajout éventuel des colonnes techniques manquantes.
- Les actions de messagerie vocale nécessitent le service avancé Gmail, le scope `gmail.modify` et une exécution sous le compte `demande.chezpapimaisongourmande@gmail.com`. `authorizeVoicemailGmailAccess` sert à déclencher et vérifier cette autorisation depuis l'éditeur Apps Script.

## Dashboard frontend

Fichiers : `chez-papi/index.html`, `chez-papi/app.js`, `chez-papi/styles.css`, `chez-papi/sw.js`.

La description fonctionnelle détaillée du frontend se trouve dans `docs/frontend-functional-spec.md`. Toute modification visible doit mettre à jour cette spécification et le présent contrat si une règle métier change.

Comportement attendu :

- Afficher les demandes actives dans le dashboard et le pipeline.
- Afficher les sept indicateurs de l'accueil dans une rangée fluide, sans regroupement ni étirement : les cartes conservent une largeur stable et reviennent automatiquement à la ligne lorsque l'espace manque.
- Commencer immédiatement le chargement du nombre de messages vocaux OVH non lus dès l'ouverture d'une session, en parallèle du reste du dashboard, puis l'actualiser automatiquement toutes les minutes et au retour sur l'application. Une actualisation silencieuse ne doit jamais reconstruire une fenêtre vocale ouverte ni interrompre un lecteur. Son activation ouvre une fenêtre dédiée élargie sur ordinateur, dont la liste est entièrement défilable, permettant l'écoute préchargée dans le lecteur natif, le rattachement puis l'ouverture de la demande exacte une fois l’analyse terminée, l’ouverture du fil Gmail par `/mail/u/0/#all/<identifiant>`, le marquage explicite comme lu et la suppression confirmée de tous les vocaux visibles.
- Afficher toutes les demandes dans `Historique`, avec filtres par date/année/trimestre.
- Afficher les dates au format français.
- Une synchronisation frontend doit s'arrêter après 30 secondes et afficher une erreur exploitable au lieu de bloquer indéfiniment l'interface.
- Une requête HTTP GET adressée par erreur à la Web App doit répondre immédiatement sans mobiliser une exécution Apps Script. Le délai volontaire réservé à la reprise des erreurs Make ne doit s'appliquer qu'aux appels Make explicitement identifiés.
- Une même session navigateur ne doit pas lancer plusieurs lectures `list` simultanées. Les onglets masqués suspendent leur lecture périodique et se resynchronisent lorsqu'ils redeviennent visibles.
- Afficher les années seules telles quelles.
- Ne pas afficher une demande à la mauvaise date à cause d'un parsing US.
- Ouvrir le fil Gmail avec le bon label selon le canal :
  - `Site Internet` -> `Historique_Wix`
  - `Téléphone` -> `Historique_Voxist`
  - autres -> `Historique_Email`
- Si `url_email_origine` est absente, reconstruire ce lien depuis `gmail_thread_id` (ou `gmail_message_id`) lorsqu'il est disponible.
- Boutons `Appeler` et `Ouvrir le fil` alignés et cohérents visuellement.
- Le champ `Demande reçue le` doit être renseigné depuis `date_reception`.
- Les relances doivent être visibles via les champs techniques quand l'IHM V2 les exploite.
- Les statistiques temporelles utilisent `date_reception`, indépendamment des filtres de l'Historique fondés sur la date d'événement.
- La transformation commerciale correspond aux demandes `Événement confirmé` ou `Événement terminé` divisées par ces demandes gagnées plus les demandes `Perdu / Sans suite`. Les dossiers ouverts et `Refusé / Complet` sont présentés séparément et exclus de ce taux.
- Les demandes sans date de réception restent visibles dans le total global, mais sont exclues des périodes datées avec un avertissement explicite.
- Pour les statistiques uniquement, la valeur historique `Téléphone + Email` est regroupée sous `Téléphone` sans réécriture de la donnée de production ; `Saisie manuelle` reste un canal distinct.

## Filtres Gmail

L'inventaire versionné des filtres actuellement configurés dans Gmail est conservé dans `docs/gmail-filters.md`. Il doit être mis à jour à chaque modification manuelle dans Gmail.

Contraintes :

- Les filtres Gmail ne doivent pas faire `Skip Inbox` sur :
  - `message@voxist.com`
  - les messages vocaux `no-reply@ovh.fr` dont l'objet commence par `Message vocal du`
  - `notifications@wix-forms.com`
  - emails clients directs probables
- Les filtres newsletter doivent exclure explicitement Voxist, OVH et Wix si leurs templates contiennent `ouvrir dans le navigateur` ou équivalent.
- Les filtres newsletter excluent également `from:invitations.mailinblack.com` pour préserver les invitations nécessitant une authentification. Le filtre dédié leur applique uniquement `Authentification_À_traiter` ; ne pas appliquer rétroactivement ces filtres aux conversations existantes.
- `Hors_Scope_Gmail` doit rester séparé de `Hors_Scope_Make` pour identifier qui a classé l'email.

## Labels Gmail attendus

- Wix traité -> `Historique_Wix`
- Voxist traité -> `Historique_Voxist`
- OVH traité -> `Historique_OVH`
- Email direct traité -> `Historique_Email`
- Hors scope Make -> `Hors_Scope_Make`
- Hors scope Gmail -> `Hors_Scope_Gmail`
- Alertes Make -> `Alerte_Make`
- Invitations Mailinblack -> `Authentification_À_traiter` (visibles en boîte de réception, hors traitement Make)

## Règles de modification obligatoires

Avant toute modification :

- Lire ce document.
- Considérer l'état fonctionnel actuel comme la référence comportementale à préserver.
- Identifier les chemins Make impactés.
- Vérifier les sources non concernées : Wix, Voxist, Email direct, Tally.
- Vérifier si la modification touche `count = 0`, `count > 0`, ou les deux.
- Vérifier qu'aucune source métier ne peut finir sans route.
- Pour toute modification structurelle de Make, disposer d'un export fonctionnel de référence et d'une procédure de retour arrière avant import.
- Ne supprimer ou fusionner aucune route avant d'avoir couvert son comportement par des tests de caractérisation.
- Utiliser `docs/make-regression-matrix.md` comme liste de contrôle pour toute modification Make.

Après toute modification :

- Valider le JSON des blueprints Make.
- Vérifier la syntaxe de `apps-script/code.gs` si touché.
- Vérifier les constantes frontend si le dashboard est touché.
- Rejouer les cas de non-régression des quatre sources, y compris les chemins anti-doublon et relance concernés.
- Mettre à jour ce document si le contrat change.
- Commit + push systématiques après validation technique.

Commandes de contrôle locales :

```bash
npm run check
git diff --check
```

## Cas de test de non-régression

Wix :

- Nouveau formulaire complet -> une ligne + accusé + `Historique_Wix`.
- Deux formulaires identiques à 5 minutes, second plus complet -> une seule ligne enrichie + un seul accusé.
- Réponse client au fil Wix -> relance sur la demande existante, pas de nouvelle ligne.

Voxist :

- Message vocal “prendre des renseignements / prestations / formules à la carte / quarantaine / 18 ans / 12 septembre” -> demande `Téléphone`, `Nouvelle demande`, `Historique_Voxist`.
- Message Voxist personnel sans indice traiteur ou événement -> `Hors_Scope_Make`.
- Message Voxist déjà connu par anti-doublon -> doit avoir une route explicite de traitement ou d'archivage.

OVH Répondeur :

- E-mail `no-reply@ovh.fr` avec transcription exploitable -> même qualification métier et même rattachement prudent que Voxist.
- E-mail OVH sans transcription mais avec audio -> transcription OpenAI, puis traitement identique.
- Nouveau vocal OVH dans un fil Gmail déjà utilisé -> anti-doublon limité au `gmail_message_id`.
- Notification OVH sans objet ni contenu de message vocal -> aucune route commerciale.
- Vocal OVH déjà traité -> aucun doublon, archivage explicite.

Email direct :

- Demande mairie cocktail 140 personnes -> demande `Entreprise`.
- Demande mariage formules/tarifs -> demande `Mariage`.
- Newsletter METRO -> `Hors_Scope_Make`, pas de ligne.
- `DEVIS VALIDE` -> relance/suivi, pas de nouvelle ligne si une fiche correspond, sinon fiche de secours `À vérifier`, jamais d'accusé, puis `Historique_Email` uniquement après écriture confirmée.
- `Re: Devis` avec “c'est parfait pour le nouveau devis” -> relance, pas de ligne.
- Ancien fil avec nouvelle prestation/date -> nouvelle ligne.

Tally :

- Nouvelle soumission production -> ligne `TALLY-...`.
- Soumission déjà connue -> pas de doublon.
- Formulaire non production -> ignoré.

Dashboard :

- `25/08/2026` affiché correctement, pas interprété comme format US.
- `11/07/2026` reste 11 juillet, pas 7 novembre.
- `2028` reste visible comme année.
- En 2026, `12/09` est affiché `12/09/2026`, jamais `09/12/2001`.
- `26/08/2026 au 27/08/2026` reste lisible et triable sur la date de début.
- `Ouvrir le fil` utilise le bon label Gmail selon le canal.

## Audit des erreurs possibles par canal

Cette section sert à raisonner avant toute correction. Une erreur peut venir de Gmail, Make, backend, Google Sheets ou dashboard.

### Téléphone / Voxist

Erreurs possibles déjà rencontrées :

- Filtre Gmail trop large qui applique `Hors_Scope_Gmail` et fait `Skip Inbox` avant Make.
- Route email relance qui capture un message Voxist.
- Anti-doublon qui bloque un nouveau message vocal parce que le `gmail_thread_id` existe déjà.
- Préfiltre Voxist trop restrictif : message vocal qualifié qui ne déclenche pas l'IA.
- IA Voxist qui classe hors scope une demande de renseignements, formules ou prestations.
- Transcription absente ou non exploitable, avec bascule vers le chemin audio.
- Numéro de téléphone extrait depuis la transcription incohérent avec le numéro appelant.
- Date sans année, par exemple `12 septembre`, qui peut être ambiguë.

Contraintes de prévention :

- Gmail ne doit pas exclure `message@voxist.com` de l'Inbox.
- Make doit traiter Voxist avant toute route email générique.
- La route principale Voxist doit se baser sur `fromEmail = message@voxist.com`, pas sur la présence exacte du mot `VOXIST` dans `fullTextBody`.
- Voxist doit être exclu des routes Email direct et Relance email.
- `checkDuplicate` Voxist doit ignorer `gmail_thread_id` et `legacy_id` basés sur le thread.
- Les mots `renseignements`, `prestations`, `formules`, `à la carte`, `quarantaine`, `18 ans` doivent qualifier le message.
- Le numéro appelant détecté par Voxist est prioritaire si la transcription contient un numéro déformé.

### Site Internet / Wix

Erreurs possibles déjà rencontrées :

- Filtre Gmail newsletter qui capture le template Wix à cause de `ouvrir dans le navigateur`.
- Même formulaire envoyé deux fois, le premier incomplet et le second complet.
- Demande Wix traitée deux fois : route Wix puis route Email direct.
- Accusé de réception envoyé à l'adresse technique Wix au lieu du client.
- Réponse client au fil Wix traitée comme nouvelle demande email.
- Transfert ou réponse Wix avec nouveau `gmail_thread_id` impossible à rattacher.

Contraintes de prévention :

- Gmail ne doit pas exclure `notifications@wix-forms.com` de l'Inbox.
- Email direct doit exclure les emails venant de Wix.
- `upsertWixDemand` doit fusionner les doublons rapprochés par empreinte `nom + email + date + téléphone`.
- Les réponses ou transferts de sujets Wix doivent passer par `updateWixFollowup`.
- Un accusé Wix ne doit partir que sur création réelle, jamais sur fusion.

### Email direct

Erreurs possibles déjà rencontrées :

- Newsletter fournisseur ou METRO classée trop tard ou provoquant une erreur JSON.
- Vraie demande mairie/collectivité classée hors scope.
- Demande mariage ou tarifs classée hors scope faute de mot `devis`.
- Réponse client à un devis existant créée comme nouvelle demande.
- Nouvelle demande envoyée dans un ancien fil classée à tort comme relance.
- Validation de devis générant un accusé automatique ou une nouvelle demande.
- Sujet `Re: Devis` bloqué trop largement.
- Mauvais rattachement si demande initiale manuelle n'a pas d'email.

Contraintes de prévention :

- Les règles IA doivent distinguer dernier message et historique cité.
- `is_followup=true` doit empêcher création et accusé.
- Une nouvelle prestation avec nouvelle date dans un ancien fil doit rester `is_followup=false`.
- Les suivis peuvent être rattachés par email+date ou nom+date.
- `DEVIS VALIDE` est analysé comme tout Email direct et reste un suivi sans accusé lorsqu'il confirme bien un échange client. Une unique candidate certaine est enrichie ; sans candidate unique, une fiche `GMAIL-<gmail_message_id>` au statut `À vérifier` est créée dans `Messages reçus`.
- Les fournisseurs et newsletters doivent rester hors scope avec résumé court, pas corps brut.

### Réseaux sociaux / Tally

Erreurs possibles :

- Soumission du mauvais formulaire Tally traitée par erreur.
- Doublon de soumission si l'anti-doublon échoue.
- Date Tally au mauvais format.
- Canal incorrect si la valeur Make change.
- Quota Google Sheets si Make relit directement la feuille.

Contraintes de prévention :

- Filtre production `formId = Gx52AQ`.
- Anti-doublon via backend `checkDuplicate`.
- Canal `Réseaux sociaux`.
- Ne pas restaurer de lecture Sheets directe dans le module anti-doublon.

### Saisie manuelle / Dashboard

Erreurs possibles :

- Date saisie manuellement au format `JJ/MM/AAAA` interprétée en format US.
- Année seule affichée comme date complète.
- Plage de dates non triable ou mal affichée.
- Canal non autorisé rejeté par backend.
- Demande initiale manuelle sans email difficile à rattacher à un suivi email.
- Écriture dashboard qui remplace des champs techniques utiles.

Contraintes de prévention :

- Le backend force `date_evenement` en texte.
- Le dashboard affiche `date_evenement` via `formatDateFR`.
- Les suivis email peuvent fallback sur nom+date quand email absent.
- Les canaux du formulaire doivent rester synchronisés avec `ALLOWED_CHANNELS`.
- Une création manuelle similaire à une ou plusieurs demandes actives ne doit pas écrire immédiatement une nouvelle ligne.
- Le dashboard doit proposer les candidates dans une fenêtre de rapprochement, permettre de consulter leurs différences sans perdre la saisie, puis exiger le choix explicite d'enrichir ou de créer malgré tout.
- Les variantes françaises d'un même téléphone, avec ou sans espaces, préfixe national ou zéro initial, doivent partager la même clé de rapprochement.

### Backend / Google Sheets / Calendar

Erreurs possibles transverses :

- Colonnes techniques absentes.
- En-têtes renommés non reconnus.
- URL rejetée par sécurité.
- Statut ou canal invalide rejeté.
- Événement calendrier non synchronisé pour certains chemins Make.
- Quota Google Apps Script ou Google Sheets.

Contraintes de prévention :

- `ensureSchemaHeaders` ajoute les colonnes techniques.
- `KEY_MAP` doit être mis à jour si un en-tête change.
- Les URLs autorisées sont `mail.google.com` et `drive.google.com`.
- Toute nouvelle création Make devrait idéalement passer par backend pour homogénéiser calendrier, dates et validation.

## Décisions issues de l'audit

Ces décisions encadrent les prochaines corrections fonctionnelles :

- Décision validée : l'architecture Make évoluera progressivement vers des routes strictement séparées par source pour Wix, Voxist et Email direct ; Tally restera dans son blueprint dédié.
- Décision validée : aucune refonte globale immédiate. Les conditions redondantes seront supprimées progressivement, uniquement après ajout de tests de caractérisation, validation des cas de non-régression et préparation d'un retour arrière.
- Décision validée : un événement Google Calendar est créé uniquement lorsque la demande passe au statut `Événement confirmé`, quel que soit son canal. `upsertWixDemand` n'a donc pas à créer d'événement pour une nouvelle demande Wix au statut `Nouvelle demande`.
- Décision validée : les écritures directes de Make vers Google Sheets pour Voxist transcription, Voxist audio, Email direct et Tally sont conservées pour l'instant, car elles ne sont pas critiques et le quota rencontré concernait les lectures. Une migration éventuelle vers le backend se fera source par source, uniquement après tests comparatifs et avec retour arrière possible.
