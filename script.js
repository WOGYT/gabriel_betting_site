import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, getDocs, updateDoc, doc, getDoc, setDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// --- 1. TA CONFIGURATION FIREBASE (À REMPLACER) ---
const firebaseConfig = {

  apiKey: "AIzaSyCGhhTqFqiC3RxvKiP0ddbgWRuinxQAWEI",

  authDomain: "gabriel-betting-site.firebaseapp.com",

  projectId: "gabriel-betting-site",

  storageBucket: "gabriel-betting-site.firebasestorage.app",

  messagingSenderId: "153889331411",

  appId: "1:153889331411:web:5b699c37f0bb5b356bdc26",

  measurementId: "G-HJ3HSS1J0E"

};

var global_const = {
    proba_presence: 0,
    taux_victoire: 0,
    total: 0,
    user: "NAN"
};


const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- 2. GESTION IMMÉDIATE DE L'INTERFACE (Ataché à 'window' pour onclick) ---
window.switchTab = function(tabId) {
    console.log("Tentative de passage à :", tabId);
    
    // Cacher toutes les sections et désactiver tous les boutons
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active-tab');
        tab.style.display = 'none';
    });
    
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

    // Afficher la section demandée et activer le bouton correspondant
    const activeTab = document.getElementById(tabId);
    if (activeTab) {
        activeTab.style.display = 'block';
        setTimeout(() => activeTab.classList.add('active-tab'), 10);
    }

    // Gestion de l'état des boutons de navigation
    if (tabId === 'presentation') {
        document.getElementById('btn-presentation')?.classList.add('active');
    } else if (tabId === 'betting') {
        document.getElementById('btn-betting')?.classList.add('active');
        // On rafraîchit les données quand on arrive sur la page des paris
        refreshDashboard();
    }
};

// --- 3. GESTION DES PARIS (Ataché à 'window' pour onclick) ---
window.placeBet = async function(matchName, choiceName, oddValue, matchId, otherName, otherOdd) {
    if (choiceName != "N/A"){
    const dejaParie = await hasUserAlreadyBet(matchId);
    console.log(`hasuser bet ${dejaParie}`);
    if (global_const.user === "NAN"){
        document.getElementById(`${matchId}`).style.color = "red";
        document.getElementById(`${matchId}`).innerText = "veulliez vous connecter pour pouvoir parier";
    }
    else if (!dejaParie){
         try {
        const matchRef = doc(db, "paris", matchId);
        // Mise à jour sur Firebase du champ spécifique
        const newValue = (parseFloat(oddValue)+ (1 - parseFloat(oddValue))/40).toFixed(2);
        await updateDoc(matchRef, {
            [choiceName]: newValue.toString(),
            [otherName]: (1 - newValue).toFixed(2).toString(),
            people_bet: arrayUnion(global_const.user),
        });
        console.log("Côte mise à jour sur Firebase !");
        refreshDashboard(); // Rafraîchir l'affichage
    } catch (e) {
        console.error("Erreur lors de la mise à jour :", e);
        alert("Une erreur est survenue lors de la mise à jour de la côte.");
    }
} else {
    document.getElementById(`${matchId}`).style.color = "red";
    document.getElementById(`${matchId}`).innerText = "Vous avez déjà posé un pari";
}
}
};

// --- 5. RÉCUPÉRATION DES DONNÉES (Tableau de bord et Grille) ---

// Fonction principale pour rafraîchir tout le dashboard
async function refreshDashboard() {
    await fetchGlobalStats(); // Charge les statistiques globales (inspiré de l'image)
    await fetchBettingCards(); // Charge la grille de paris individuels
}

// A. Statistiques Globales (inspiré par l'image)
async function fetchGlobalStats() {
    const container = document.getElementById('dashboard-stats-container');
    if (!container) return;
    container.innerHTML = `<p class="loader">Mise à jour...</p>`;

    try {
        // Cible le document spécifique "general" de la collection "stats_globales"
        const statsRef = doc(db, "stats_globales", "general");
        const docSnap = await getDoc(statsRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            container.innerHTML = ""; // Vider le loader

            // Carte 1 : Présence Moyenne
            const card1 = document.createElement('div');
            card1.className = 'stat-card';
            card1.innerHTML = `
                <div class="stat-card-title">Présence moyenne BU</div>
                <div class="stat-card-value">${data.presence_moyenne || "N/A"}</div>
            `;
            container.appendChild(card1);

            // Carte 2 : Secteur Plus Assidu
            const card2 = document.createElement('div');
            card2.className = 'stat-card';
            card2.innerHTML = `
                <div class="stat-card-title">Taux de vérité des informations</div>
                <div class="stat-card-value">${parseInt(data.presence_moyenne)/parseInt(data.total) || "N/A"} %</div>
            `;
            container.appendChild(card2);

            // Carte 3 : Asso Plus Représentée
            const card3 = document.createElement('div');
            card3.className = 'stat-card';
            card3.innerHTML = `
                <div class="stat-card-title">Probabilité de la prochaine venu </div>
                <div class="stat-card-value">${data.proba_venu || "N/A"} %</div>
            `;
            container.appendChild(card3);
            const card4 = document.createElement('div');
            card4.className = 'stat-card';
            card4.innerHTML = `
                <div class="stat-card-title">Probabilité de présence </div>
                <div class="stat-card-value">${data.proba_presence || "N/A"} %</div>
            `;
            container.appendChild(card4);
        } else {
            container.innerHTML = `<p>Veuillez créer le document 'general' dans la collection 'stats_globales' sur Firestore.</p>`;
        }
    } catch (error) {
        console.error("Erreur stats globales :", error);
        container.innerHTML = `<p style="color:red">Erreur de connexion aux statistiques globales.</p>`;
    }
}

async function hasUserAlreadyBet(matchId) {
    // Erreur si l'utilisateur n'est pas connecté dans le code
    if (!global_const.user) {
        console.error("ERREUR : Aucun utilisateur n'est stocké dans global_const.user");
        return false;
    }

    const matchRef = doc(db, "paris", matchId);
    const matchSnap = await getDoc(matchRef);

    if (matchSnap.exists()) {
        const data = matchSnap.data();
        
        // On récupère la liste. Si le champ n'existe pas, on prend []
        const list = data.people_bet || [];
        
        // On vérifie si c'est bien une liste
        if (!Array.isArray(list)) {
            console.error("ERREUR : people_bet n'est pas une liste dans Firebase !");
            return false;
        }

        const resultat = list.includes(global_const.user);
        console.log(`Recherche de ${global_const.user} dans [${list}] : ${resultat}`);
        return resultat;
    }
    return false;
}

// Fonction pour hasher le mot de passe en SHA-256
async function hashString(string) {
    const utf8 = new TextEncoder().encode(string);
    const hashBuffer = await crypto.subtle.digest('SHA-256', utf8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Importation supplémentaire nécessaire (à vérifier en haut de ton script.js)
// import { setDoc, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Gestionnaire du formulaire d'inscription
document.getElementById('signup-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('signup-user').value.trim();
    const pass = document.getElementById('signup-password').value;
    const msgElement = document.getElementById('signup-msg');

    if (!user || !pass) return;

    try {
        // 1. Vérifier si l'utilisateur existe déjà
        const userRef = doc(db, "Comptes", user);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
            msgElement.style.color = "red";
            msgElement.innerText = "Cet utilisateur existe déjà.";
            return;
        }

        // 2. Si inexistant, on hashe le mot de passe
        const hashedPass = await hashString(pass);

        // 3. On crée le document dans la collection "comptes"
        // L'ID du document sera le nom d'utilisateur
        await setDoc(userRef, {
            mdp_hash: hashedPass,
            date_creation: new Date().toISOString(),
            money: 1000
        });
        

        msgElement.style.color = "green";
        msgElement.innerText = "Compte créé avec succès ! Connectez-vous.";
        
        // Optionnel : redirection automatique vers la connexion après 2 secondes
        setTimeout(() => switchTab('connection'), 2000);

    } catch (error) {
        console.error("Erreur lors de l'inscription :", error);
        msgElement.style.color = "red";
        msgElement.innerText = "Erreur lors de la création du compte.";
    }
});

// Gestionnaire du formulaire de connexion
document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('admin-user').value;
    const pass = document.getElementById('admin-password').value;
    const msgElement = document.getElementById('login-msg');

    try {
        // 1. On hashe le mot de passe saisi par l'utilisateur
        const hashedInput = await hashString(pass);

        // 2. On va chercher le document portant le nom de l'utilisateur dans "comptes"
        const userRef = doc(db, "Comptes", user);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
            // 3. On récupère le hash stocké dans le champ (ex: "mdp_hash")s
            const storedHash = userSnap.data().mdp_hash;
            // console.log(`In userSnep exists: firebase Hash = ${storedHash}, calculated hash= ${hashedInput}`);

            if (storedHash === hashedInput) {
                msgElement.style.color = "green";
                msgElement.innerText = "Connexion réussie !";
                global_const.user = user.toString();
                
                // Optionnel : stocker l'état de connexion ou rediriger
                console.log("Bienvenue", user);
                // window.switchTab('betting'); 
            } else {
                msgElement.style.color = "red";
                msgElement.innerText = "Mot de passe incorrect.";
            }
        } else {
            msgElement.style.color = "red";
            msgElement.innerText = "Utilisateur introuvable.";
        }
    } catch (error) {
        console.error("Erreur de connexion :", error);
        msgElement.style.color = "red";
        msgElement.innerText = "Erreur technique lors de la connexion.";
    }
});

// B. Grille de Paris Individuels (inspiré par l'image)
async function fetchBettingCards() {
    const container = document.getElementById('betting-grid-container');
    if (!container) return;
    container.innerHTML = `<p class="loader">Mise à jour...</p>`;

    var total_temp = 0;
    var temp_taux_victoire = 0;
    var temp_proba_presence = 0;
    try {
        // Récupère tous les documents de la collection "matchs"
        const parisRef = collection(db, "paris");
        const querySnapshot = await getDocs(parisRef);
        container.innerHTML = ""; // Vider le loader

        if (querySnapshot.empty) {
            container.innerHTML = `<p>Aucun match disponible pour le moment.</p>`;
            return;
        }

        const clean = (txt) => String(txt || "N/A").replace(/'/g, "\\'");

        querySnapshot.forEach((docSnapshot) => {
            const data = docSnapshot.data();
            const id = docSnapshot.id;
            if (data.result != 1){
            temp_taux_victoire = temp_taux_victoire + data.result;
            temp_proba_presence = (temp_proba_presence + data.bet_1)/global_const.total;
            total_temp += 1;
            const cote_1 = data[data.bet_1];
            const cote_2 = data[data.bet_2];
            console.log(`Result cotes  = ${cote_1} and ${cote_2}`);
            // Création de la carte de pari individuel
            const card = document.createElement('div');
            card.className = 'bet-card';
            card.innerHTML = `
                <div class="bet-header">
                    <span class="bet-category">${clean(data.cate)|| "N/A"}</span>
                    <span class="bet-name">${clean(data.nom_paris) || "Match sans nom"}</span>
                </div>
                
                <div class="odds-row">
                    <div class="odd-box" onclick="placeBet('${clean(data.nom_paris) || "N/A"}', '${data.bet_1 || "N/A"}', '${cote_1|| "N/A"}', '${id}', '${data.bet_2 || "N/A"}', '${cote_2 || "N/A"}')">
                        <span class="odd-label">${data.bet_1}</span>
                        <span class="odd-value">${(parseFloat(cote_1)*100).toFixed(2).toString() || "N/A"} %</span>
                    </div>
                    <div class="odd-box" onclick="placeBet('${clean(data.nom_paris) || "N/A"}', '${data.bet_2 || "N/A"}', '${cote_2 || "N/A"}', '${id}', '${data.bet_1 || "N/A"}', '${cote_1 || "N/A"}')">
                        <span class="odd-label">${data.bet_2}</span>
                        <span class="odd-value">${(parseFloat(cote_2)*100).toFixed(2).toString() || "N/A"} %</span>
                    </div>
                    <br></br>
                    <p id="${id}" style="margin-top: 15px; font-size: 0.9em;"></p>
                </div>
            `;
            container.appendChild(card);
            }
        });
    } catch (error) {
        console.error("Erreur grille paris :", error);
        container.innerHTML = `<p style="color:red">Erreur de connexion aux matchs sur Firebase.</p>`;
    }
    const statsRef = doc(db, "stats_globales", "general");
    if (total_temp > global_const.total){
    global_const.total = total_temp;
    await updateDoc(statsRef, {
            "total": (global_const.total).toString()
            });
    }
    if (global_const.proba_presence.toString() != temp_proba_presence.toString()){
    global_const.proba_presence = temp_proba_presence
    await updateDoc(statsRef, {
            "proba_presence": (global_const.proba_presence).toString()
        });
        console.log("Côte mise à jour sur Firebase !");
        refreshDashboard(); // Rafraîchir l'affichage
    }
    if (global_const.taux_victoire.toString() !=temp_taux_victoire.toString()){
    global_const.taux_victoire = temp_taux_victoire
    await updateDoc(statsRef, {
            "rapport": ((parseInt(global_const.taux_victoire)/global_const.total)).toString()
        });
        console.log("Côte mise à jour sur Firebase !");
        refreshDashboard(); // Rafraîchir l'affichage
    }
    // "rapport": ((parseInt(global_const.taux_victoire)/global_const.total)).toString(),
            // "proba_presence": (global_const.proba_presence).toString(),
            // "total": (global_const.total).toString() REFAIRE LA LOGIQUE SI DESSSUS
}

// --- 6. INITIALISATION AU Lancement DE LA PAGE ---
// On s'assure d'afficher la présentation par défaut
window.switchTab('presentation');