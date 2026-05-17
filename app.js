import { S3Client, ListBucketsCommand } from "https://cdn.jsdelivr.net/gh/aws-sdk/client-s3@3.873.0/index.min.mjs";

const s3 = new S3Client({
  region: "eu-west-3",
  credentials: {
    accessKeyId: "TODO",
    secretAccessKey: "TODO"
  }
});

const res = await s3.send(new ListBucketsCommand({}));
console.log(res.Buckets);
