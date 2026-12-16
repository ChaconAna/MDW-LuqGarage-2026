import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencias = vi.hoisted(() => ({ autorizar: vi.fn(), listar: vi.fn(), busqueda: "" }));

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useState: () => [dependencias.busqueda, vi.fn()],
}));
vi.mock("@/components/ui/input", () => ({
  Input: (props: React.ComponentProps<"input">) => React.createElement("input", props),
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, asChild, variant, size, ...props }: React.ComponentProps<"button"> & { asChild?: boolean; variant?: string; size?: string }) => {
    void variant;
    void size;
    return asChild ? React.createElement(React.Fragment, {}, children) : React.createElement("button", props, children);
  },
}));

vi.mock("@/lib/authPagina", () => ({ autorizarPagina: dependencias.autorizar }));
vi.mock("@/lib/db/siniestro", () => ({ listarSiniestros: dependencias.listar }));
vi.mock("@/lib/schemas/siniestro", async () => import("../../../lib/schemas/siniestro"));
vi.mock("@/lib/utils", () => ({ clasesEnlaceTexto: "enlace" }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/link", () => ({ default: ({ children, prefetch, ...props }: React.ComponentProps<"a"> & { prefetch?: boolean }) => { void prefetch; return React.createElement("a", props, children); } }));
vi.mock("@/components/layout/ContenedorPagina", () => ({ default: ({ children }: { children: React.ReactNode }) => React.createElement("div", {}, children) }));
vi.mock("@/components/siniestros/TablaSiniestros", () => ({ default: () => React.createElement("div", {}, "Tabla de siniestros") }));

import SiniestrosPage from "./page";

beforeEach(() => {
  vi.resetAllMocks();
  dependencias.busqueda = "";
  vi.stubGlobal("React", React);
  dependencias.listar.mockResolvedValue({ siniestros: [], total: 0 });
});

describe("textos del listado de siniestros", () => {
  async function renderizarTabla(total = 11) {
    const { default: TablaSiniestros } = await vi.importActual<typeof import("../../../components/siniestros/TablaSiniestros")>("../../../components/siniestros/TablaSiniestros");
    return renderToStaticMarkup(React.createElement(TablaSiniestros, {
      siniestros: [{ id: "siniestro-1", numeroSiniestro: "SIN-001", cliente: "Ana Pérez", patente: "AA123BB", aseguradora: "Seguros", gradoDano: "LEVE", estado: "REGISTRADO" }],
      pagina: 1,
      totalPaginas: Math.max(1, Math.ceil(total / 10)),
      total,
    }));
  }

  it.each([1, 10, 11])("informa el total real de %s registros y el alcance de la búsqueda", async (total) => {
    const html = await renderizarTabla(total);
    expect(html).toContain(`${total} ${total === 1 ? "siniestro registrado" : "siniestros registrados"}.`);
    expect(html).toContain("Buscar por número de siniestro");
    expect(html).toContain("La búsqueda se limita a esta página.");
    expect(html).toContain('aria-describedby="alcance-filtro-siniestros"');
    expect(html).not.toContain("Resultados en esta página:");
  });

  it.each([["sin-001", 1], ["inexistente", 0]] as const)("informa los resultados locales para %s", async (busqueda, cantidad) => {
    dependencias.busqueda = busqueda;
    const html = await renderizarTabla();
    expect(html).toContain(`Resultados en esta página: ${cantidad}.`);
    expect(html).toContain("11 siniestros registrados.");
    expect(html).toContain('role="status"');
    if (cantidad === 0) expect(html).toContain("No hay resultados en esta página.");
    else expect(html).toContain('href="/siniestros/siniestro-1"');
  });

  it("no anuncia resultados para una búsqueda en blanco", async () => {
    dependencias.busqueda = "   ";
    expect(await renderizarTabla()).not.toContain("Resultados en esta página:");
  });
});

describe("acceso al registro desde el listado de siniestros", () => {
  it.each(["RECEPCIONISTA", "ENCARGADO_DEL_TALLER"])("muestra un enlace navegable para %s incluso sin registros", async (rol) => {
    dependencias.autorizar.mockResolvedValue({ autorizado: true, usuario: { rol } });
    const html = renderToStaticMarkup(await SiniestrosPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('<a href="/siniestros/nuevo"');
    expect(html).toContain("Registrar siniestro");
    expect(dependencias.autorizar).toHaveBeenCalledWith(["RECEPCIONISTA", "ENCARGADO_DEL_TALLER"]);
    expect(dependencias.listar).toHaveBeenCalledExactlyOnceWith(1, 10);
  });

  it.each(["MECANICO", "ADMINISTRADOR"])("no muestra el enlace ni consulta siniestros para %s", async (rol) => {
    dependencias.autorizar.mockResolvedValue({ autorizado: false, usuario: { rol } });
    const html = renderToStaticMarkup(await SiniestrosPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Acceso denegado");
    expect(html).not.toContain("/siniestros/nuevo");
    expect(dependencias.listar).not.toHaveBeenCalled();
  });
});
