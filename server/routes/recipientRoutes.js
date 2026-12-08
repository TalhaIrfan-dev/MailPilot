import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import {
  createRecipient,
  editRecipient,
  importRecipients,
  listRecipients,
  removeRecipient
} from "../services/recipientService.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    const allowed = /\.(xlsx|xls|csv)$/i.test(file.originalname);
    callback(allowed ? null : new Error("Upload an .xlsx, .xls, or .csv file."), allowed);
  }
});

router.get("/", async (request, response, next) => {
  try {
    const recipients = await listRecipients(request.query.search || "");
    response.json({ success: true, count: recipients.length, recipients });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (request, response, next) => {
  try {
    const recipient = await createRecipient(request.body);
    response.status(201).json({ success: true, recipient });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (request, response, next) => {
  try {
    const recipient = await editRecipient(request.params.id, request.body);
    response.json({ success: true, recipient });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (request, response, next) => {
  try {
    await removeRecipient(request.params.id);
    response.json({ success: true, message: "Recipient deleted." });
  } catch (error) {
    next(error);
  }
});

router.post("/import/preview", upload.single("file"), (request, response, next) => {
  try {
    if (!request.file) {
      const error = new Error("Choose an Excel or CSV file first.");
      error.statusCode = 400;
      throw error;
    }

    const workbook = XLSX.read(request.file.buffer, { type: "buffer" });
    const sheetName = request.body.sheetName || workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    if (!worksheet) {
      const error = new Error("The selected worksheet was not found.");
      error.statusCode = 400;
      throw error;
    }

    const rows = XLSX.utils.sheet_to_json(worksheet, {
      defval: "",
      raw: false,
      blankrows: false
    });
    const columns = rows.length ? Object.keys(rows[0]) : [];

    response.json({
      success: true,
      fileName: request.file.originalname,
      sheetNames: workbook.SheetNames,
      selectedSheet: sheetName,
      columns,
      totalRows: rows.length,
      preview: rows.slice(0, 10),
      rows
    });
  } catch (error) {
    next(error);
  }
});

router.post("/import", async (request, response, next) => {
  try {
    const { rows, mapping } = request.body;
    if (!Array.isArray(rows) || !mapping || !mapping.name || !mapping.email) {
      const error = new Error("Rows and mappings for name and email are required.");
      error.statusCode = 400;
      throw error;
    }

    const mappedRows = rows.map((row) => ({
      name: row[mapping.name],
      email: row[mapping.email],
      backupEmail: mapping.backupEmail ? row[mapping.backupEmail] : "",
      organization: mapping.organization ? row[mapping.organization] : "",
      category: mapping.category ? row[mapping.category] : "",
      notes: mapping.notes ? row[mapping.notes] : ""
    }));

    const result = await importRecipients(mappedRows);
    response.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
