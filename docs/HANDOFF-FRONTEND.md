# Frontend → Luis: qué conectar

Rama `frontend/ux-visual-refinement`, PR #5. El frontend está terminado y
funcionando de punta a punta, pero contra el SDK de prueba. **Falta un solo
punto de conexión.**

No hace falta mergear a `main` para probarlo: conviene trabajar sobre esta rama
y recién después unirla.

---

## 1. El único archivo que tenés que tocar

[`frontend/src/app/services.ts`](../frontend/src/app/services.ts), función
`createLiveProtocolSDK()`:

```ts
export function createLiveProtocolSDK(): ProtocolSDK {
  return new UnavailableProtocolSDK();   // ← reemplazá esto
}
```

Devolvé tu implementación de `ProtocolSDK` (la interfaz de
[`sdk/protocol.ts`](../sdk/protocol.ts), sin cambios) y la app entera pasa a
operar contra Preprod real. **Ninguna pantalla cambia.** El adaptador CIP-30 ya
está puesto al lado, en la misma función.

Si una operación todavía no está lista, lanzá un `ProtocolError` con el `code`
que corresponda: la interfaz ya muestra el mensaje y deja el resto usable.

---

## 2. Cómo verlo andando ahora mismo

```bash
cd frontend
npm install
npm run dev
```

- `http://localhost:5173/` abre en **Cardano Preprod** y pide conectar Lace.
- `http://localhost:5173/?mode=demo` abre con datos de prueba y tres
  identidades intercambiables, para recorrer los flujos sin wallet.
- `http://localhost:5173/?mode=demo&reset=1` vuelve los datos al estado inicial.

Verificación: `npm run typecheck`, `npm test` (50 tests), `npm run build`.

---

## 3. De dónde saca la interfaz cada permiso

Nada está decidido por el diseño. Todo sale del contrato de integración, así
que si tu SDK responde distinto, la interfaz cambia sola:

| En pantalla | Lo decide |
|---|---|
| El rol en la pill de la wallet | la dirección autenticada contra `holderAddress`, `developerAddress` y el `newBuyerAddress` de la cesión |
| Monto de la cuota | `position.nextInstallment.amount` |
| "Firmar con Lace" habilitado | `position.allowedActions` |
| Las tres filas de firmas | `session.requiredSignatures` (`SELLER` / `DEVELOPER` / `BUYER`) y su flag `signed` |
| Qué fila puede accionar esta cuenta | `transfer.allowedActions` y `session.canSign` |
| El hash del comprobante y su link al explorer | `session.txHash`, enlazado solo en modo real |

---

## 4. Tres decisiones que necesito de vos

Ninguna está resuelta inventando un endpoint. Las tres tienen un parche
provisorio marcado como tal en el código.

> **Resueltos 13/12.** 4.1 y 4.2 ya están en el contrato (`propertyUrl` en
> `OfferTerms`, `getIssuedPositions()` en `ProtocolSDK`) con sus tests. 4.3
> también: el validador de posición existe en `on-chain/validators/position.ak`.
> Se dejan descritos porque explican por qué el contrato cambió.

### 4.1 `OfferTerms` no tenía campo para el link del inmueble

La desarrolladora suele tener su propia página de la unidad. Hoy el formulario
concatena la URL al `propertyReference` (texto libre) y el frontend la vuelve a
extraer de ahí.

**Propuesta:** un `propertyUrl?: string` opcional en `OfferTerms`.

### 4.2 `getPositions` devuelve solo las posiciones del titular

Está explícito en el contrato. Eso deja sin cartera a la desarrolladora y sin
contrato en pantalla al comprador entrante de una cesión.

Parche actual, **dentro de lo que el contrato permite** (`getPosition` autoriza
a emisor, titular y cesionario designado): se recorren los `positionId` de las
ofertas propias y de las solicitudes de cesión, y se pide `getPosition` una por
una. Es correcto pero es O(ofertas + cesiones).

**Propuesta:** un `getIssuedPositions()`, o un argumento de filtro en
`getPositions`.

### 4.3 No existe todavía el validador de posición

`on-chain/validators/` tiene solo `giftcard.ak`, el ejemplo del scaffold. No
hay Datum de posición ni `holder_pkh` / `developer_pkh` / `buyer_pkh`, así que
las reglas de bloqueo que muestra la interfaz **no salen de un validador**:
salen de `allowedActions` y `canSign`, que calcula el backend.

Cuando publiques el validador con los pkh en el Datum, la fuente cambia sin
tocar la interfaz: las filas ya están mapeadas a
`session.requiredSignatures[].role`.

---

## 5. Lo que el diseño pide y el protocolo no hace

Está en [`frontend/DESIGN.md`](../frontend/DESIGN.md), al final, en **"Where the
design and the protocol disagree"**. Resumen: el diseño asume que la
desarrolladora autoriza antes de que acepte el comprador (el protocolo exige al
revés), y muestra un diálogo de firma para pasos que son administrativos. En
los dos casos mandó el protocolo.

---

## 6. Qué no toqué

`sdk/types.ts`, `sdk/protocol.ts`, `on-chain/`, `off-chain/` y el resto del
backend están sin modificar. Todos los cambios de esta rama son dentro de
`frontend/`.
