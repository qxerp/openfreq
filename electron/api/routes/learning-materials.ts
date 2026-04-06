import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, dirname, join } from "node:path";
import { app } from "electron";
import { getAllSettings, setSetting } from "../../utils/store";
import type { HostApiContext } from "../context";
import { parseJsonBody, sendJson } from "../route-utils";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
const LEARNING_MATERIALS_ROOT = "learning-materials";

type LearningMaterialRecord = {
	id: string;
	name: string;
	size: number;
	localPath: string;
	addedAt: string;
};

type UploadBody = {
	base64?: string;
	fileName?: string;
	mimeType?: string;
};

async function persistLearningMaterials(
	materials: LearningMaterialRecord[],
): Promise<void> {
	await setSetting("learningMaterials", materials);
}

async function listLearningMaterials(): Promise<LearningMaterialRecord[]> {
	const settings = await getAllSettings();
	return settings.learningMaterials;
}

export async function handleLearningMaterialsRoutes(
	req: IncomingMessage,
	res: ServerResponse,
	url: URL,
	_ctx: HostApiContext,
): Promise<boolean> {
	if (
		url.pathname === "/api/learning-materials/upload" &&
		req.method === "POST"
	) {
		try {
			const body = await parseJsonBody<UploadBody>(req);
			const base64 = body.base64?.trim();
			const originalFileName = basename(body.fileName?.trim() || "");

			if (!base64 || !originalFileName) {
				sendJson(res, 400, {
					success: false,
					error: "base64 and fileName are required",
				});
				return true;
			}

			let buffer: Buffer;
			try {
				buffer = Buffer.from(base64, "base64");
			} catch {
				sendJson(res, 400, { success: false, error: "Invalid base64 payload" });
				return true;
			}

			if (buffer.length > MAX_FILE_SIZE_BYTES) {
				sendJson(res, 413, {
					success: false,
					error: "File exceeds 50MB limit",
				});
				return true;
			}

			const id = randomUUID();
			const addedAt = new Date().toISOString();
			const userDataPath = app.getPath("userData");
			const folderPath = join(userDataPath, LEARNING_MATERIALS_ROOT, id);
			const localPath = join(folderPath, originalFileName);

			const fsP = await import("node:fs/promises");
			await fsP.mkdir(folderPath, { recursive: true });
			await fsP.writeFile(localPath, buffer);

			const newRecord: LearningMaterialRecord = {
				id,
				name: originalFileName,
				size: buffer.length,
				localPath,
				addedAt,
			};

			const existingMaterials = await listLearningMaterials();
			await persistLearningMaterials([...existingMaterials, newRecord]);

			sendJson(res, 200, newRecord);
		} catch (error) {
			sendJson(res, 500, { success: false, error: String(error) });
		}
		return true;
	}

	if (url.pathname === "/api/learning-materials/list" && req.method === "GET") {
		sendJson(res, 200, await listLearningMaterials());
		return true;
	}

	if (url.pathname === "/api/learning-materials/list" && req.method === "PUT") {
		try {
			const body = await parseJsonBody<LearningMaterialRecord[]>(req);
			const nextMaterials = Array.isArray(body) ? body : [];
			await persistLearningMaterials(nextMaterials);
			sendJson(res, 200, { success: true });
		} catch (error) {
			sendJson(res, 500, { success: false, error: String(error) });
		}
		return true;
	}

	if (
		url.pathname.startsWith("/api/learning-materials/") &&
		req.method === "DELETE"
	) {
		const id = url.pathname.slice("/api/learning-materials/".length);
		if (!id) {
			sendJson(res, 400, { success: false, error: "Material id is required" });
			return true;
		}

		try {
			const materials = await listLearningMaterials();
			const target = materials.find((material) => material.id === id);
			if (!target) {
				sendJson(res, 404, {
					success: false,
					error: "Learning material not found",
				});
				return true;
			}

			const fsP = await import("node:fs/promises");
			await fsP.rm(target.localPath, { force: true });

			const parentDir = dirname(target.localPath);
			await fsP.rm(parentDir, { recursive: true, force: true });

			const nextMaterials = materials.filter((material) => material.id !== id);
			await persistLearningMaterials(nextMaterials);
			sendJson(res, 200, { success: true });
		} catch (error) {
			sendJson(res, 500, { success: false, error: String(error) });
		}
		return true;
	}

	if (
		url.pathname.startsWith("/api/learning-materials/") &&
		req.method === "GET"
	) {
		const id = url.pathname.slice("/api/learning-materials/".length);
		if (!id) {
			sendJson(res, 400, { success: false, error: "Material id is required" });
			return true;
		}
		try {
			const materials = await listLearningMaterials();
			const target = materials.find((material) => material.id === id);
			if (!target) {
				sendJson(res, 404, { success: false, error: "Learning material not found" });
				return true;
			}
			// Only allow text-based files
			const textExts = [".txt", ".md", ".csv", ".json", ".xml", ".html", ".css", ".js", ".ts", ".py"];
			const ext = target.name.substring(target.name.lastIndexOf(".")).toLowerCase();
			if (!textExts.includes(ext)) {
				sendJson(res, 400, { success: false, error: "Unsupported file format for learning. Only text-based files (.txt, .md, .csv, etc.) are supported." });
				return true;
			}
			const fsP = await import("node:fs/promises");
			const content = await fsP.readFile(target.localPath, "utf-8");
			sendJson(res, 200, { id: target.id, name: target.name, content });
		} catch (error) {
			sendJson(res, 500, { success: false, error: String(error) });
		}
		return true;
	}

	return false;
}
