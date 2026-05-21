import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} from "https://cdn.jsdelivr.net/gh/aws-sdk/client-s3@3.873.0/index.min.mjs";

const LS_KEY = "s3drive.creds";

let s3 = null;
let currentBucket = null;

const $ = (id) => document.getElementById(id);
const configPanel = $("config-panel");
const bucketSelect = $("bucket-select");
const tbody = $("objects-tbody");
const toast = $("toast");

function showToast(msg, ok = true) {
  toast.textContent = msg;
  toast.classList.remove("hidden");
  toast.style.borderColor = ok ? "#404040" : "#7f1d1d";
  setTimeout(() => toast.classList.add("hidden"), 3000);
}

function humanSize(bytes) {
  if (!bytes) return "0 o";
  const units = ["o", "Ko", "Mo", "Go", "To"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + " " + units[i];
}

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function extOf(key) {
  const m = key.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : "—";
}

function escapeAttr(s) {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

// --- credentials ---
function loadCreds() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveCreds(c) { localStorage.setItem(LS_KEY, JSON.stringify(c)); }
function clearCreds() { localStorage.removeItem(LS_KEY); }

function buildClient(c) {
  return new S3Client({
    region: c.region || "eu-west-3",
    credentials: {
      accessKeyId: c.accessKeyId,
      secretAccessKey: c.secretAccessKey,
      ...(c.sessionToken ? { sessionToken: c.sessionToken } : {})
    }
  });
}

function openConfig() {
  const c = loadCreds();
  if (c) {
    $("cfg-key").value = c.accessKeyId || "";
    $("cfg-secret").value = c.secretAccessKey || "";
    $("cfg-token").value = c.sessionToken || "";
    $("cfg-region").value = c.region || "eu-west-3";
  }
  configPanel.classList.remove("hidden");
}
function closeConfig() { configPanel.classList.add("hidden"); }

$("open-config").addEventListener("click", openConfig);

$("cfg-save").addEventListener("click", async () => {
  const creds = {
    accessKeyId: $("cfg-key").value.trim(),
    secretAccessKey: $("cfg-secret").value.trim(),
    sessionToken: $("cfg-token").value.trim(),
    region: $("cfg-region").value.trim() || "eu-west-3"
  };
  if (!creds.accessKeyId || !creds.secretAccessKey) {
    showToast("Clé et secret obligatoires", false);
    return;
  }
  saveCreds(creds);
  s3 = buildClient(creds);
  $("region-badge").textContent = creds.region;
  closeConfig();
  await loadBuckets();
});

$("cfg-clear").addEventListener("click", () => {
  if (!confirm("Effacer les identifiants stockés ?")) return;
  clearCreds();
  s3 = null;
  currentBucket = null;
  bucketSelect.innerHTML = '<option value="">— aucun —</option>';
  tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-8 text-center text-neutral-500">Identifiants supprimés.</td></tr>';
  $("region-badge").textContent = "";
  showToast("Identifiants effacés");
  closeConfig();
});

// --- buckets ---
async function loadBuckets() {
  if (!s3) return;
  try {
    const res = await s3.send(new ListBucketsCommand({}));
    const buckets = res.Buckets || [];
    bucketSelect.innerHTML = '<option value="">— aucun —</option>' +
      buckets.map(b => `<option value="${b.Name}">${b.Name}</option>`).join("");

    if (buckets.length === 0) showToast("Aucun bucket accessible", false);
  } catch (err) {
    // ListBuckets échoue souvent depuis le navigateur (pas de CORS côté AWS),
    // on ne spamme pas l'utilisateur. Il peut entrer le bucket à la main.
    console.warn("ListBuckets indisponible :", err.message || err.name);
  }
}

$("refresh-buckets").addEventListener("click", loadBuckets);

$("bucket-manual-go").addEventListener("click", () => {
  const name = $("bucket-manual").value.trim();
  if (!name) return;
  currentBucket = name;
  bucketSelect.value = "";
  loadObjects();
});

$("bucket-manual").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("bucket-manual-go").click();
});

bucketSelect.addEventListener("change", (e) => {
  currentBucket = e.target.value || null;
  if (currentBucket) loadObjects();
  else tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-8 text-center text-neutral-500">Sélectionne un bucket.</td></tr>';
});

// --- objets ---
async function loadObjects() {
  if (!s3 || !currentBucket) return;
  tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-6 text-center text-neutral-500">Chargement…</td></tr>';
  try {
    const res = await s3.send(new ListObjectsV2Command({ Bucket: currentBucket }));
    const items = res.Contents || [];
    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-8 text-center text-neutral-500">Bucket vide.</td></tr>';
      return;
    }
    tbody.innerHTML = items.map(rowHtml).join("");

    tbody.querySelectorAll("[data-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.action;
        const key = btn.dataset.key;
        if (action === "download") downloadObject(key);
        else if (action === "delete") deleteObject(key);
      });
    });
  } catch (err) {
    console.error(err);
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-6 text-center text-red-400">Erreur : ${err.message || err.name}</td></tr>`;
  }
}

function rowHtml(o) {
  const safeKey = escapeAttr(o.Key);
  return `
    <tr>
      <td class="px-4 py-2">${escapeAttr(o.Key)}</td>
      <td class="px-4 py-2 text-neutral-400">${extOf(o.Key)}</td>
      <td class="px-4 py-2 text-neutral-400">${humanSize(o.Size || 0)}</td>
      <td class="px-4 py-2 text-neutral-400">${fmtDate(o.LastModified)}</td>
      <td class="px-4 py-2 text-right whitespace-nowrap">
        <button class="btn-icon" data-action="download" data-key="${safeKey}">Télécharger</button>
        <button class="btn-icon danger" data-action="delete" data-key="${safeKey}">Supprimer</button>
      </td>
    </tr>
  `;
}

async function downloadObject(key) {
  try {
    showToast("Téléchargement…");
    const res = await s3.send(new GetObjectCommand({ Bucket: currentBucket, Key: key }));
    const blob = await new Response(res.Body).blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = key.split("/").pop();
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast("Erreur téléchargement : " + err.message, false);
  }
}

async function deleteObject(key) {
  if (!confirm(`Supprimer "${key}" ? L'action est irréversible.`)) return;
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: currentBucket, Key: key }));
    showToast("Supprimé");
    loadObjects();
  } catch (err) {
    showToast("Erreur suppression : " + err.message, false);
  }
}

$("upload-input").addEventListener("change", async (e) => {
  if (!currentBucket) {
    showToast("Choisis d'abord un bucket", false);
    e.target.value = "";
    return;
  }
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  const status = $("upload-status");
  status.classList.remove("hidden");

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    status.textContent = `Upload ${i + 1}/${files.length} : ${f.name}…`;
    try {
      await s3.send(new PutObjectCommand({
        Bucket: currentBucket,
        Key: f.name,
        Body: f,
        ContentType: f.type || "application/octet-stream"
      }));
    } catch (err) {
      showToast(`Échec ${f.name} : ${err.message}`, false);
    }
  }

  status.textContent = "";
  status.classList.add("hidden");
  e.target.value = "";
  showToast(`${files.length} fichier(s) chargé(s)`);
  loadObjects();
});

(async function init() {
  const c = loadCreds();
  if (c && c.accessKeyId && c.secretAccessKey) {
    s3 = buildClient(c);
    $("region-badge").textContent = c.region || "eu-west-3";
    await loadBuckets();
  } else {
    openConfig();
  }
})();
