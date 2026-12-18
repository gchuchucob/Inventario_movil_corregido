// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import App from './App';
import { createLocalBackend } from './services/backend/local';
import { EMPLOYEE, OWNER, setupBusiness, useJsdomStorage } from './test/helpers';

useJsdomStorage();

beforeEach(() => {
  localStorage.clear();
  window.history.pushState({}, '', '/');
});

afterEach(() => cleanup());

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Inicio de sesión y cuentas', () => {
  it('sin sesión muestra la pantalla de iniciar sesión', () => {
    render(<App backend={createLocalBackend()} />);
    expect(screen.getAllByText('Iniciar sesión').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Correo')).toBeTruthy();
  });

  it('el encargado crea su negocio y entra al POS vacío', async () => {
    render(<App backend={createLocalBackend()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Crear cuenta' }));
    fill('Tu nombre', OWNER.name);
    fill('Nombre del negocio', OWNER.businessName);
    fill('Correo', OWNER.email);
    fill('Contraseña', OWNER.password);
    fireEvent.click(screen.getByRole('button', { name: 'Crear mi negocio' }));
    expect(await screen.findByText('Aún no hay productos')).toBeTruthy();
    expect(screen.getAllByText(OWNER.businessName).length).toBeGreaterThan(0);
  });

  it('muestra un error claro con una contraseña incorrecta', async () => {
    const { backend } = await setupBusiness();
    await backend.signOut();
    render(<App backend={backend} />);
    fill('Correo', OWNER.email);
    fill('Contraseña', 'otra-clave');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeTruthy();
  });

  it('un empleado con código queda esperando aprobación y entra cuando lo aprueban', async () => {
    const { backend, joinCode } = await setupBusiness();
    await backend.signOut();
    render(<App backend={backend} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Crear cuenta' }));
    fireEvent.click(screen.getByText('Soy empleado'));
    fill('Tu nombre', EMPLOYEE.name);
    fill('Código del negocio', joinCode.toLowerCase());
    fill('Correo', EMPLOYEE.email);
    fill('Contraseña', EMPLOYEE.password);
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar acceso' }));
    expect(await screen.findByText('Esperando aprobación')).toBeTruthy();

    const session = JSON.parse(localStorage.getItem('pos_local_session')!) as { uid: string };
    await act(async () => {
      await backend.updateMember(session.uid, { status: 'active', role: 'cashier' });
    });
    expect(await screen.findByText('Aún no hay productos')).toBeTruthy();
    // Un cajero no ve Equipo ni Configuración.
    expect(screen.queryByText('Equipo')).toBeNull();
    expect(screen.queryByText('Configuración')).toBeNull();
  });

  it('rechaza un código de negocio que no existe', async () => {
    render(<App backend={createLocalBackend()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Crear cuenta' }));
    fireEvent.click(screen.getByText('Soy empleado'));
    fill('Tu nombre', EMPLOYEE.name);
    fill('Código del negocio', 'ZZZZZZ');
    fill('Correo', EMPLOYEE.email);
    fill('Contraseña', EMPLOYEE.password);
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar acceso' }));
    expect(await screen.findByText(/Ese código de negocio no existe/)).toBeTruthy();
  });
});

describe('POS', () => {
  it('F2 abre el lector de códigos', async () => {
    const { backend } = await setupBusiness();
    render(<App backend={backend} />);
    await screen.findByText('Aún no hay productos');
    fireEvent.keyDown(window, { key: 'F2' });
    expect(screen.getAllByText(/Escáner de Código de Barras/i).length).toBe(1);
  });
});
