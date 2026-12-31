import { expect, type Page, test } from '@playwright/test';

async function openFilters(page: Page) {
  await page.getByRole('button', { name: 'Filtrar y ordenar' }).click();
  await expect(page.getByRole('dialog', { name: 'Filtrar y ordenar' })).toBeVisible();
}

async function firstProductPath(page: Page): Promise<string> {
  await page.goto('/catalogo');
  const href = await page.locator('main article a').first().getAttribute('href');
  if (!href) throw new Error('El catálogo no tiene productos');
  return href;
}

test('Restablecer limpia los dos límites de precio', async ({ page }) => {
  await page.goto('/catalogo');
  await openFilters(page);
  const min = page.getByLabel('Desde');
  const max = page.getByLabel('Hasta');
  const ceiling = await max.inputValue();

  await min.fill('90');
  await expect(page).toHaveURL(/precio_min=90/);
  await max.fill('200');
  await expect(page).toHaveURL(/precio_max=200/);
  await page.getByRole('button', { name: 'Restablecer' }).click();

  await expect(min).toHaveValue('0');
  await expect(max).toHaveValue(ceiling);
  await expect(page).not.toHaveURL(/precio_/);

  await min.fill('');
  await page.getByRole('button', { name: 'Restablecer' }).click();
  await expect(min).toHaveValue('0');
});

for (const path of ['/', '/catalogo', '/libro-de-reclamaciones']) {
  test(`sin referencias ARIA rotas en ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    const missing = await page.evaluate(() =>
      ['aria-controls', 'aria-describedby', 'aria-labelledby'].flatMap((attribute) =>
        [...document.querySelectorAll(`[${attribute}]`)].flatMap((element) =>
          (element.getAttribute(attribute) ?? '')
            .split(/\s+/)
            // Radix referencia el id de su diálogo aunque esté cerrado.
            .filter((id) => id && !id.startsWith('radix-') && !document.getElementById(id)),
        ),
      ),
    );
    expect(missing).toEqual([]);
  });
}

test('el botón del menú móvil controla el panel que abre', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.locator('#nav-drawer')).toBeVisible();
});

test('todo control enfocado muestra contorno en colores forzados', async ({ browser, page }) => {
  const product = await firstProductPath(page);
  const context = await browser.newContext({ forcedColors: 'active' });
  const forced = await context.newPage();
  for (const path of ['/', product, '/libro-de-reclamaciones', '/login']) {
    await forced.goto(path);
    const withoutOutline = await forced.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea')]
        .filter((element) => {
          element.focus({ focusVisible: true } as FocusOptions);
          if (document.activeElement !== element || element.classList.contains('sr-only')) return false;
          return getComputedStyle(element).outlineStyle === 'none';
        })
        .map((element) => element.id || element.textContent),
    );
    expect(withoutOutline, path).toEqual([]);
  }
  await context.close();
});

test('con movimiento reducido el panel de filtros no se desliza', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/catalogo');
  await openFilters(page);
  const transforms = await page.evaluate(() => {
    const sheet = document.querySelector<HTMLElement>('[data-slot="sheet-content"]');
    if (!sheet) return null;
    const style = getComputedStyle(sheet);
    return ['--tw-enter-translate-x', '--tw-exit-translate-x'].map((name) => style.getPropertyValue(name).trim());
  });
  expect(transforms).toEqual(['0', '0']);
  await context.close();
});

test('la barra de aviso está dentro del encabezado', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('header').getByText(/Flores frescas/).first()).toBeAttached();
});

test('cambiar de pestaña en Más vendidos no pide datos al servidor', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const tabs = page.getByRole('navigation', { name: 'Categorías de productos más vendidos' });
  await tabs.scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('bestsellers=')) requests.push(request.url());
  });
  await tabs.getByRole('button').nth(1).click();
  await expect(page).toHaveURL(/bestsellers=/);
  await page.waitForTimeout(500);
  expect(requests).toEqual([]);
});

test('al llegar al final del carrusel el foco pasa a la otra flecha', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto('/');
  const section = page.locator('#catalogo');
  const next = section.getByRole('button', { name: 'Ver más' });
  await next.focus();
  for (let press = 0; press < 12 && (await next.count()) > 0; press += 1) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  await expect(next).toHaveCount(0);
  await expect(section.getByRole('button', { name: 'Ver anteriores' })).toBeFocused();
  await context.close();
});

test('el foco no queda tapado por las barras fijas del catálogo', async ({ page }) => {
  await page.goto('/catalogo');
  await page.locator('footer a').first().focus();
  for (let press = 0; press < 25; press += 1) {
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(60);
    const covered = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused?.closest('section[aria-label="Productos"]')) return false;
      const box = focused.getBoundingClientRect();
      return Array.from({ length: 9 }, (_, step) => box.top + (box.height * (step + 0.5)) / 9)
        .filter((y) => y > 0 && y < window.innerHeight)
        .every((y) => !focused.contains(document.elementFromPoint(box.left + box.width / 2, y)));
    });
    expect(covered).toBe(false);
  }
});

test('los enlaces externos avisan que abren otra pestaña y el correo no abre ninguna', async ({ page }) => {
  await page.goto('/libro-de-reclamaciones');
  const main = page.locator('main');
  await expect(main.getByRole('link', { name: /WhatsApp.*se abre en una pestaña nueva/ })).toHaveAttribute('target', '_blank');
  await expect(main.locator('a[href^="mailto:"]')).not.toHaveAttribute('target', '_blank');
});

test('la contraseña se puede mostrar y ocultar', async ({ page }) => {
  await page.goto('/login');
  const password = page.getByRole('textbox', { name: 'Contraseña' }).or(page.locator('#password')).first();
  await password.fill('secreta');
  const toggle = page.getByRole('button', { name: 'Mostrar contraseña' });
  await toggle.click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('secreta');
});

test('sin JavaScript el login no deja la contraseña en la URL', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/login');
  await page.locator('#email').fill('nadie@example.com');
  await page.locator('#password').fill('secreta');
  const [request] = await Promise.all([
    page.waitForRequest((candidate) => candidate.isNavigationRequest()),
    page.getByRole('button', { name: 'Ingresar' }).click(),
  ]);
  expect(request.method()).toBe('POST');
  expect(request.url()).not.toContain('secreta');
  await context.close();
});

for (const path of ['/', '/catalogo', '/buscar', '/libro-de-reclamaciones', '/login']) {
  test(`respeta el tamaño de letra del sistema sin desbordar en ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(path);
    await expect(page.locator('meta[name="text-scale"]')).toHaveAttribute('content', 'scale');
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    if (path === '/') {
      const covered = await page.evaluate(() => {
        const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
        const kicker = document.querySelector('#hero h1')?.previousElementSibling?.getBoundingClientRect().top ?? 0;
        return kicker < header;
      });
      expect(covered).toBe(false);
    }
    if (path === '/login') return;
    const search = await page.locator('header').getByRole('link', { name: 'Buscar' }).boundingBox();
    expect(search && search.x + search.width).toBeLessThanOrEqual(390);
  });
}
