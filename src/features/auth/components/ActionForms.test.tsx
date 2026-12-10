import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { ToastProvider } from '@/components/ui/toast';

const { createStaffActionMock, refreshMock } = vi.hoisted(() => ({
  createStaffActionMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: refreshMock }) }));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('../actions', () => ({
  assignUserToClassAction: vi.fn(),
  changePasswordAction: vi.fn(),
  createStaffAction: createStaffActionMock,
  generateJoinCodeAction: vi.fn(),
  updateStaffAction: vi.fn(),
}));

import { CreateStaffForm } from './ActionForms';

function renderForm() {
  return render(<NextIntlClientProvider locale="en" messages={en}>
    <ToastProvider><CreateStaffForm /></ToastProvider>
  </NextIntlClientProvider>);
}

describe('CreateStaffForm', () => {
  beforeEach(() => {
    createStaffActionMock.mockReset().mockResolvedValue({ ok: true, data: null });
    refreshMock.mockReset();
  });

  it('resets the form, shows success, and refreshes the user list after success', async () => {
    renderForm();
    const form = screen.getByRole('button', { name: en.admin.create }).closest('form');
    expect(form).not.toBeNull();
    fireEvent.change(screen.getByLabelText(en.admin.email), { target: { value: 'new.teacher@example.com' } });
    fireEvent.change(screen.getByLabelText(en.admin.temporaryPassword), { target: { value: 'a-strong-temporary-password' } });
    fireEvent.change(screen.getByLabelText(en.admin.fullName), { target: { value: 'New Teacher' } });
    fireEvent.submit(form!);

    await screen.findByText(en.admin.created);
    await waitFor(() => expect(refreshMock).toHaveBeenCalledOnce());
    expect(screen.getByLabelText(en.admin.email)).toHaveValue('');
    expect(screen.getByLabelText(en.admin.temporaryPassword)).toHaveValue('');
    expect(createStaffActionMock).toHaveBeenCalledOnce();
  });
});
