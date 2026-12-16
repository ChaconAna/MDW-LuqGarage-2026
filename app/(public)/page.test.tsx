import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const deps = vi.hoisted(() => ({ usuario: vi.fn(), redirect: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }));

vi.mock("@/lib/auth", async () => {
  const { ErrorAutenticacion } = await import("../../lib/auth");
  return { ErrorAutenticacion, requerirUsuario: deps.usuario };
});
vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: deps.signIn, signOut: deps.signOut }));
vi.mock("@/lib/db/usuario", () => ({ obtenerUsuarioParaAutorizacionPorId: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: deps.redirect }));
vi.mock("@/components/ui/button", () => ({
  Button: (props: React.ComponentProps<"button">) => React.createElement("button", props),
}));
vi.mock("@/components/layout/LogoLuqGarage", () => ({ default: () => React.createElement("span", {}, "LuqGarage") }));

import { ErrorAutenticacion } from "../../lib/auth";
import Home from "./page";
import LoginPage from "./login/page";

const redireccion = new Error("Redirección de prueba");

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("React", React);
  deps.redirect.mockImplementation(() => { throw redireccion; });
});

describe("entrada según sesión y rol", () => {
  it.each([Home, LoginPage])("redirige a los roles con pantallas disponibles", async (pagina) => {
    for (const [rol, destino] of [
      ["RECEPCIONISTA", "/siniestros"],
      ["ENCARGADO_DEL_TALLER", "/siniestros"],
      ["MECANICO", "/ordenes-trabajo"],
    ]) {
      deps.usuario.mockResolvedValue({ id: "usuario", rol });
      await expect(pagina()).rejects.toBe(redireccion);
      expect(deps.redirect).toHaveBeenLastCalledWith(destino);
    }
  });

  it("envía al administrador desde login al inicio", async () => {
    deps.usuario.mockResolvedValue({ id: "usuario", rol: "ADMINISTRADOR" });
    await expect(LoginPage()).rejects.toBe(redireccion);
    expect(deps.redirect).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("conserva el cierre de sesión del administrador sin ofrecer módulos ajenos", async () => {
    deps.usuario.mockResolvedValue({ id: "usuario", rol: "ADMINISTRADOR" });
    const pagina = await Home();
    const html = renderToStaticMarkup(pagina);
    expect(html).toContain("No hay pantallas disponibles para tu rol.");
    expect(html).toContain("Cerrar sesión");
    expect(html).not.toContain("<a");
    expect(deps.redirect).not.toHaveBeenCalled();
    expect(deps.signOut).not.toHaveBeenCalled();
    const formulario = React.Children.toArray(pagina.props.children).find(
      (elemento) => React.isValidElement(elemento) && elemento.type === "form",
    );
    expect(React.isValidElement(formulario)).toBe(true);
    if (!React.isValidElement<React.ComponentProps<"form">>(formulario)) throw new Error("Falta el formulario de cierre de sesión");
    const action = formulario.props.action;
    expect(typeof action).toBe("function");
    if (typeof action !== "function") throw new Error("Falta la acción de cierre de sesión");
    await action(new FormData());
    expect(deps.signOut).toHaveBeenCalledExactlyOnceWith({ redirectTo: "/login" });
  });

  it("redirige al visitante sin sesión al login", async () => {
    deps.usuario.mockRejectedValue(new ErrorAutenticacion());
    await expect(Home()).rejects.toBe(redireccion);
    expect(deps.redirect).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it("conserva el inicio de sesión con Google para el visitante", async () => {
    deps.usuario.mockRejectedValue(new ErrorAutenticacion());
    expect(renderToStaticMarkup(await LoginPage())).toContain("Entrar con Google");
    expect(deps.redirect).not.toHaveBeenCalled();
    expect(deps.signIn).not.toHaveBeenCalled();
  });

  it.each([Home, LoginPage])("propaga fallas inesperadas sin cambiar el acceso", async (pagina) => {
    const error = new Error("Error de prueba");
    deps.usuario.mockRejectedValue(error);
    await expect(pagina()).rejects.toBe(error);
    expect(deps.redirect).not.toHaveBeenCalled();
  });
});
