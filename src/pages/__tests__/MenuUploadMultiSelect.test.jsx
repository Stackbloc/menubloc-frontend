/* @vitest-environment jsdom */
/**
 * File Picker Contract: menu uploads. Every selected photo or file reaches the upload request, in the
 * order shown (docs/guardrails/2026-12-08_owner-backend-file-picker-contract.md).
 */
import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({ apiPost: vi.fn(), apiPostForm: vi.fn() }));
vi.mock("../../lib/api.js", async (importOriginal) => ({ ...(await importOriginal()), ...api }));
vi.mock("../../lib/menuCaptureImagePdf.js", () => ({
  convertImageFileToPdf: vi.fn(async (f) => new File(["pdf"], `${f.name}.pdf`, { type: "application/pdf" })),
}));
vi.mock("../../context/ConsumerContext.jsx", () => ({
  useConsumer: () => ({ isAuthenticated: true, loading: false, consumer: { email: "diner@example.test" } }),
}));
vi.mock("../../context/LanguageContext.jsx", () => ({ useLanguage: () => ({ t: (k) => k }) }));
vi.mock("../../components/StickyPageHeader.jsx", () => ({ default: () => null }));

vi.mock("../../context/OperatorContext.jsx", () => ({ useOperator: () => ({ selectedRestaurant: null, operator: null }) }));

import MenuCapturePage from "../MenuCapturePage.jsx";
import PdfUploadPage from "../PdfUploadPage.jsx";
import SpreadsheetUploadPage from "../SpreadsheetUploadPage.jsx";
import { MenuPagePicker } from "../../components/files/OwnerFilePicker.jsx";

const photo = (i) => new File([`bytes-${i}`], `page-${i}.jpg`, { type: "image/jpeg", lastModified: i });
const photos = (n, from = 1) => Array.from({ length: n }, (_, i) => photo(from + i));
const choose = (files) => fireEvent.change(screen.getByLabelText("Choose menu photos"), { target: { files } });
const names = () => screen.queryAllByTestId("selected-file").map((li) => li.textContent.match(/page-\d+\.jpg/)[0]);

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ ok: false }) }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MenuPagePicker", () => {
  function Harness() {
    const [files, setFiles] = useState([]);
    return <MenuPagePicker files={files} onChange={setFiles} />;
  }

  it("opens the photo library for many photos, with the camera as a separate button", () => {
    render(<Harness />);
    const library = screen.getByLabelText("Choose menu photos");
    expect(library.multiple).toBe(true);
    expect(library.hasAttribute("capture")).toBe(false);
    expect(screen.getByLabelText("Take a menu photo").getAttribute("capture")).toBe("environment");
  });

  it("accumulates picks, removes one and reorders", () => {
    render(<Harness />);
    choose(photos(2));
    choose(photos(3, 3));
    expect(names()).toEqual(["page-1.jpg", "page-2.jpg", "page-3.jpg", "page-4.jpg", "page-5.jpg"]);
    fireEvent.click(screen.getByLabelText("Remove page-2.jpg"));
    fireEvent.click(screen.getByLabelText("Move page-5.jpg earlier"));
    fireEvent.click(screen.getByLabelText("Move page-1.jpg later"));
    expect(names()).toEqual(["page-3.jpg", "page-1.jpg", "page-5.jpg", "page-4.jpg"]);
  });

  it("names anything it does not add", () => {
    render(<Harness />);
    choose([photo(1), new File(["x"], "notes.txt", { type: "text/plain" })]);
    choose([photo(1)]);
    expect(names()).toEqual(["page-1.jpg"]);
    expect(within(screen.getByTestId("menu-page-picker")).getByRole("status").textContent).toContain("Already selected: page-1.jpg");
  });
});

describe("Add a menu (/menu-capture) sends every selected photo", () => {
  let sessions;
  const sent = () =>
    api.apiPostForm.mock.calls.map(([url, form]) => [url.split("/")[3], form.get("page_number"), form.get("image_file").name]);
  const finishes = () => api.apiPost.mock.calls.filter(([url]) => url.endsWith("/finish"));

  async function openPicker() {
    sessions = 0;
    api.apiPost.mockImplementation(async (url) =>
      url.endsWith("/start") ? { ok: true, capture_session_id: `s${++sessions}` } : { ok: true, queued: true }
    );
    api.apiPostForm.mockResolvedValue({ ok: true });
    render(
      <MemoryRouter initialEntries={["/menu-capture?restaurant_id=55&name=Test%20Diner"]}>
        <Routes>
          <Route path="/menu-capture" element={<MenuCapturePage />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByLabelText("Choose menu photos");
  }

  const submit = () => {
    fireEvent.click(screen.getByRole("button", { name: "Continue to review" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit menu" }));
  };

  it.each([1, 2, 5, 10])("%i photo(s)", async (n) => {
    await openPicker();
    choose(photos(n));
    expect(api.apiPostForm).not.toHaveBeenCalled();
    submit();
    await waitFor(() => expect(finishes()).toHaveLength(1));
    expect(sent()).toEqual(photos(n).map((f, i) => ["s1", String(i + 1), f.name]));
  });

  it("does not submit when a photo fails, and a retry sends the whole selection to a fresh session", async () => {
    await openPicker();
    choose(photos(3));
    api.apiPostForm.mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error("boom"));
    submit();
    await screen.findByText(/Photo 2 \(page-2\.jpg\) did not upload/);
    expect(finishes()).toHaveLength(0);

    api.apiPostForm.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Submit menu" }));
    await waitFor(() => expect(finishes()).toHaveLength(1));
    expect(sent().map((c) => c.slice(0, 2))).toEqual([["s2", "1"], ["s2", "2"], ["s2", "3"]]);
    expect(finishes()[0][0]).toContain("/s2/finish");
  });
});

describe("Restaurant signup upload screens send every selected file", () => {
  const signup = {
    restaurant_id: 55,
    restaurant_name: "Test Diner",
    email: "owner@example.test",
    owner_token: "test-token",
  };
  const open = (path, Page, extra = {}) =>
    render(
      <MemoryRouter initialEntries={[{ pathname: path, state: { ...signup, ...extra } }]}>
        <Routes>
          <Route path={path} element={<Page />} />
        </Routes>
      </MemoryRouter>
    );
  const json = (body) => ({ ok: true, status: 200, json: async () => body });
  let calls;
  beforeEach(() => {
    calls = [];
    globalThis.fetch = vi.fn(async (url, init = {}) => {
      calls.push([String(url), init.body]);
      if (String(url).endsWith("/menu-session/start")) return json({ ok: true, upload_session_id: "u1" });
      return json({ ok: true, items_found: 1, items_inserted: 1 });
    });
  });
  const to = (part) => calls.filter(([url]) => url.includes(part));

  it.each([1, 2, 5, 10])("photo upload page: %i photo(s)", async (n) => {
    open("/restaurant/ocr-upload", PdfUploadPage, { ingestion_method: "ocr" });
    fireEvent.click(await screen.findByRole("button", { name: /Skip/ }));
    choose(photos(n));
    expect(to("/page")).toHaveLength(0);
    const submit = screen.getByRole("button", { name: "Submit menu" });
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(to("/u1/finish")).not.toHaveLength(0));
    expect(to("/u1/page").map(([, form]) => [form.get("page_number"), form.get("image_file").name])).toEqual(
      photos(n).map((f, i) => [String(i + 1), f.name])
    );
  });

  it.each([1, 2, 5, 10])("PDF upload page: %i PDF(s)", async (n) => {
    open("/restaurant/pdf-upload", PdfUploadPage, { ingestion_method: "pdf" });
    const input = document.querySelector('input[type="file"]');
    expect(input.multiple).toBe(true);
    const pdfs = Array.from({ length: n }, (_, i) => new File([`%PDF ${i}`], `menu-${i + 1}.pdf`, { type: "application/pdf", lastModified: i }));
    fireEvent.change(input, { target: { files: pdfs } });
    const submit = screen.getByRole("button", { name: "Upload PDF" });
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(to("/menu-upload/pdf")).toHaveLength(n));
    expect(to("/menu-upload/pdf").map(([, form]) => form.get("file").name)).toEqual(pdfs.map((f) => f.name));
  });

  it("a rejected file is named and does not block the PDFs that were accepted", async () => {
    open("/restaurant/pdf-upload", PdfUploadPage, { ingestion_method: "pdf" });
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(["%PDF"], "menu.pdf", { type: "application/pdf" }), new File(["x"], "notes.txt", { type: "text/plain" })] },
    });
    expect(screen.getByText(/Not added: notes\.txt/)).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: "Upload PDF" }).disabled).toBe(false));
  });

  it.each([1, 2, 5, 10])("spreadsheet page: %i CSV file(s) go in one submit", async (n) => {
    open("/restaurant/spreadsheet-upload", SpreadsheetUploadPage);
    const input = document.querySelector('input[type="file"]');
    expect(input.multiple).toBe(true);
    const csvs = Array.from({ length: n }, (_, i) => {
      const text = `item_name,price\nDish ${i + 1},5`;
      const file = new File([text], `menu-${i + 1}.csv`, { type: "text/csv", lastModified: i });
      file.text = async () => text;
      return file;
    });
    fireEvent.change(input, { target: { files: csvs } });
    await waitFor(() => expect(screen.getAllByTestId("selected-file")).toHaveLength(n));
    fireEvent.click(document.querySelector('button[type="submit"]'));
    await waitFor(() => expect(to("/menu-upload/spreadsheet")).toHaveLength(1));
    expect(JSON.parse(to("/menu-upload/spreadsheet")[0][1]).items.map((i) => i.name)).toEqual(
      csvs.map((_, i) => `Dish ${i + 1}`)
    );
  });
});
