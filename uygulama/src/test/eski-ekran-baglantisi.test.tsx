// Ana adres ('/') yeni programa yönleniyor; "eski ekran" bağlantıları yedek adrese ('/eski') gitmeli.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Giris from '@/pages/Giris';

vi.mock('@/data/oturum', () => ({ useOturum: () => ({ sonKullanici: '' }) }));

describe('eski ekran bağlantısı', () => {
  it('giriş sayfasındaki bağlantı /eski adresine gider', () => {
    render(<Giris />);
    expect(screen.getByRole('link', { name: /Eski ekranla devam et/ }).getAttribute('href')).toBe('/eski');
  });
});
