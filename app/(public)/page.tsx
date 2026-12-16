import { ErrorAutenticacion, requerirUsuario, type UsuarioAutenticado } from "@/lib/auth";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";

export default async function Home() {
  let usuario: UsuarioAutenticado;

  try {
    usuario = await requerirUsuario();
  } catch (error: unknown) {
    if (error instanceof ErrorAutenticacion) {
      redirect("/login");
    }

    throw error;
  }

  if (
    usuario.rol === "RECEPCIONISTA" ||
    usuario.rol === "ENCARGADO_DEL_TALLER"
  ) {
    redirect("/siniestros");
  }

  if (usuario.rol === "MECANICO") {
    redirect("/ordenes-trabajo");
  }

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">LuqGarage</h1>
      <p className="mt-2 text-sm opacity-70">
        Gestión de talleres de chapa y pintura.
      </p>
      <p className="mt-6 text-sm">
        No hay pantallas disponibles para tu rol.
      </p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
        className="mt-6"
      >
        <Button type="submit">Cerrar sesión</Button>
      </form>
    </main>
  );
}
