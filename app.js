import {
  S3Client,
  ListBucketsCommand,
  ListObjectsV2Command
} from "https://cdn.jsdelivr.net/gh/aws-sdk/client-s3@3.873.0/index.min.mjs";

// TODO: variabiliser les credentials (panneau de config)
const s3 = new S3Client({
  region: "eu-west-3",
  credentials: {
    accessKeyId: "TODO",
    secretAccessKey: "TODO"
  }
});

const bucketSelect = document.getElementById("bucket-select");
const tbody = document.getElementById("objects-tbody");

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

async function loadBuckets() {
  const res = await s3.send(new ListBucketsCommand({}));
  const buckets = res.Buckets || [];
  bucketSelect.innerHTML = '<option value="">— aucun —</option>' +
    buckets.map(b => `<option value="${b.Name}">${b.Name}</option>`).join("");
}

async function loadObjects(bucket) {
  tbody.innerHTML = '<tr><td colspan="4" class="px-4 py-6 text-center text-neutral-500">Chargement…</td></tr>';
  const res = await s3.send(new ListObjectsV2Command({ Bucket: bucket }));
  const items = res.Contents || [];
  if (items.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="px-4 py-8 text-center text-neutral-500">Bucket vide.</td></tr>';
    return;
  }
  tbody.innerHTML = items.map(o => `
    <tr>
      <td class="px-4 py-2">${o.Key}</td>
      <td class="px-4 py-2 text-neutral-400">${extOf(o.Key)}</td>
      <td class="px-4 py-2 text-neutral-400">${humanSize(o.Size)}</td>
      <td class="px-4 py-2 text-neutral-400">${fmtDate(o.LastModified)}</td>
    </tr>
  `).join("");
}

bucketSelect.addEventListener("change", (e) => {
  if (e.target.value) loadObjects(e.target.value);
});

loadBuckets();
