# Punto de venta para negocios de la comunidad

POS con inventario, clientes (CRM), ventas y reportes. Funciona en celular, tablet y computadora, y sigue vendiendo sin internet: las ventas se guardan en el equipo y se suben solas a Firebase cuando vuelve la señal.

## Cuentas y roles

- **Encargado**: crea la cuenta del negocio. Acceso completo, incluido Equipo y Configuración.
- **Supervisor**: vende, maneja inventario, anula ventas y ve reportes.
- **Cajero**: solo vende y registra clientes.

Para sumar un empleado: el encargado abre **Equipo** y comparte el código del negocio. El empleado elige *Crear cuenta → Soy empleado*, escribe el código y queda **por aprobar** hasta que el encargado lo apruebe y le asigne un rol. El encargado también puede desactivar a un empleado en cualquier momento.

## Probar en tu computadora

```bash
npm install
npm run dev        # http://localhost:3000
```

Sin configurar Firebase arranca en **modo local**: las cuentas y los datos se guardan solo en ese navegador. Sirve para probar.

## Conectar Firebase

1. En la [consola de Firebase](https://console.firebase.google.com) abre tu proyecto (o crea uno).
2. **Authentication → Método de acceso**: activa *Correo electrónico/contraseña*.
3. **Firestore Database**: créala en modo producción.
4. **Configuración del proyecto → Tus apps → Web**: copia los datos de configuración.
5. Copia `.env.example` como `.env.local` y pega esos datos.
6. Publica las reglas de seguridad y la app:

```bash
npx firebase login
npx firebase use --add          # elige tu proyecto
npm run deploy                  # compila y sube hosting + reglas de Firestore
```

## Estructura de datos (Firestore)

| Ruta | Contenido |
| --- | --- |
| `users/{uid}` | Perfil: negocio, rol y estado (`pending`, `active`, `disabled`) |
| `businesses/{id}` | Nombre, encargado, código de invitación y datos del recibo |
| `businesses/{id}/products` | Inventario |
| `businesses/{id}/customers` | Clientes |
| `businesses/{id}/transactions` | Ventas |
| `joinCodes/{código}` | Código de invitación → negocio |

Las reglas (`firestore.rules`) garantizan en el servidor lo mismo que la app: un cajero solo puede mover el stock al vender y registrar ventas a su nombre, nadie se asigna un rol solo y nadie ve los datos de otro negocio.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Revisa tipos y compila a `dist/` |
| `npm test` | Pruebas de la app |
| `npm run test:rules` | Pruebas de las reglas de Firestore en el emulador (necesita Java) |
| `npm run deploy` | Compila y publica en Firebase |

## Código

```
src/
  context/AuthContext.tsx     sesión, perfil y negocio
  context/StoreContext.tsx    carrito, ventas, inventario y clientes
  services/backend/           firebase.ts (nube) y local.ts (pruebas), misma interfaz
  lib/permissions.ts          qué puede hacer cada rol
  pages/                      pantallas (Vender, Inventario, Ventas, Clientes, Reportes, Equipo, Configuración)
firestore.rules               reglas de seguridad
rules-tests/                  pruebas de las reglas
```
