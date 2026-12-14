// Marcar atividade como feita, direto da lista do calendário
const base = 'https://www.gstatic.com/firebasejs/10.8.1/';
const [{ getApp }, { getDatabase, ref, update }, { getAuth }] = await Promise.all(
  ['firebase-app.js', 'firebase-database.js', 'firebase-auth.js'].map(f => import(base + f)));

const db = getDatabase(getApp());
const auth = getAuth(getApp());

window.marcarFeito = (id, feito) => {
  if (!auth.currentUser) return alert('⚠️ Entre com uma conta Google autorizada para marcar atividades.');
  update(ref(db, 'roteiro/' + id), { concluido: feito })
    .catch(e => alert('Não foi possível salvar: ' + e.message));
};
