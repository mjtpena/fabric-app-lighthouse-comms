import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Lighthouse Comms — Major-Incident Updates',
  scenes: [
    {
      name: 'Chart overview',
      say: 'On Boxing Day with three people on call, Lighthouse Comms keeps every major-incident update on a visible nautical cadence.',
      run: async (page) => {
        await page.goto('/');
        await page.getByTestId('lighthouse-chart').waitFor();
      },
    },
    {
      name: 'Overdue lighthouse',
      say: 'Checkout payment timeouts is a SEV-1 whose customer light has gone dark—fifty minutes overdue—while its ships drift offshore.',
      run: async (page) => {
        await page.getByRole('button', { name: /Checkout payment gateway timeouts/i }).first().click();
      },
    },
    {
      name: 'Fatigue lens',
      say: 'Switching to the role fatigue lens highlights keeper lamps held past four hours so commanders rotate before burnout.',
      run: async (page) => {
        await page.getByRole('button', { name: /Role fatigue/i }).click();
      },
    },
    {
      name: 'View as comms',
      say: 'Switching the view to Comms shows the watch from the communications lead perspective.',
      run: async (page) => {
        await page.getByRole('button', { name: /Comms/i }).first().click();
      },
    },
    {
      name: 'Table parity',
      say: 'Toggling to the table view shows the exact same next-due clocks and compliance percentages per audience.',
      run: async (page) => {
        await page.getByRole('button', { name: /Table/i }).click();
        await page.getByTestId('incident-table').waitFor();
      },
    },
    {
      name: 'Signal lamp lint',
      say: 'In the Signal lamp, customer updates are linted live for impact, action, and a promised next-update time.',
      run: async (page) => {
        await page.goto('/#/signal-lamp');
        await page.getByLabel('Next update promised (minutes)').fill('');
        await page
          .getByLabel('Update message')
          .fill('Checkout API returning 504 errors. Team is failing over to secondary region.');
        await page.getByTestId('lint-panel').waitFor();
      },
    },
    {
      name: 'Close-out guard',
      say: 'Resolving an incident requires a final customer message and a postmortem owner within five business days.',
      run: async (page) => {
        await page.goto('/#/close-out');
        await page.getByRole('button', { name: /Resolve incident/i }).click();
        await page.getByTestId('close-out-error').waitFor();
      },
    },
  ],
};
