import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { ToastProvider } from '@/components/ui/toast';

const { createStudentActionMock, importStudentsActionMock, refreshMock, replaceMock } = vi.hoisted(() => ({
  createStudentActionMock: vi.fn(),
  importStudentsActionMock: vi.fn(),
  refreshMock: vi.fn(),
  replaceMock: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/admin/students',
  useRouter: () => ({ refresh: refreshMock, replace: replaceMock }),
}));
vi.mock('../actions', () => ({
  createStudentAction: createStudentActionMock,
  importStudentsAction: importStudentsActionMock,
}));

import { StudentForms } from './student-forms';

function renderForms() {
  return render(<NextIntlClientProvider locale="en" messages={en}>
    <ToastProvider><StudentForms selectedClassId="class-1" classes={[{ id: 'class-1', name: '1B' }, { id: 'class-2', name: '2A' }]} /></ToastProvider>
  </NextIntlClientProvider>);
}

describe('StudentForms class selection and CSV feedback', () => {
  beforeEach(() => {
    createStudentActionMock.mockReset().mockResolvedValue({ ok: true, data: { id: 'student-1' } });
    importStudentsActionMock.mockReset().mockResolvedValue({ ok: true, data: { inserted: 3 } });
    refreshMock.mockReset();
    replaceMock.mockReset();
  });

  it('keeps the roster class in the URL and reports the imported student count', async () => {
    renderForms();
    const classSelects = screen.getAllByLabelText(en.classes.class);
    fireEvent.change(classSelects[0], { target: { value: 'class-2' } });
    expect(classSelects[1]).toHaveValue('class-2');
    expect(replaceMock).toHaveBeenCalledWith('/admin/students?classId=class-2', { scroll: false });

    const csv = new File(['code,display_name\nST21,Student Twenty One\nST22,Student Twenty Two\nST23,Student Twenty Three'], 'students.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText(en.classes.chooseFile), { target: { files: [csv] } });
    await screen.findByText(`${en.classes.preview} · 3`);
    fireEvent.click(screen.getByRole('button', { name: en.classes.confirmImport }));

    await screen.findByText(en.classes.imported.replace('{count}', '3'));
    expect(importStudentsActionMock).toHaveBeenCalledWith({
      classId: 'class-2',
      students: [
        { code: 'ST21', displayName: 'Student Twenty One' },
        { code: 'ST22', displayName: 'Student Twenty Two' },
        { code: 'ST23', displayName: 'Student Twenty Three' },
      ],
    });
    await waitFor(() => expect(refreshMock).toHaveBeenCalledOnce());
    expect(replaceMock).toHaveBeenLastCalledWith('/admin/students?classId=class-2', { scroll: false });
  });
});
