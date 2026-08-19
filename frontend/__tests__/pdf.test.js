import { generatePDF } from '../src/utils/pdf';

// Mock expo-print and expo-sharing
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn().mockResolvedValue({ uri: 'file:///test.pdf' }),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('generatePDF', () => {
  it('generates a PDF and returns a URI', async () => {
    const uri = await generatePDF('Test content', 'Test Document');
    expect(uri).toBe('file:///test.pdf');
  });

  it('escapes HTML in filename and content', async () => {
    const Print = require('expo-print');
    Print.printToFileAsync.mockClear();
    await generatePDF('<script>alert("xss")</script>', { title: '<img src=x onerror=alert(1)>' });
    
    const calledHtml = Print.printToFileAsync.mock.calls[0][0].html;
    expect(calledHtml).toContain('&lt;script&gt;');
    expect(calledHtml).toContain('&lt;img');
    expect(calledHtml).not.toContain('<script>');
  });

  it('handles null/undefined inputs gracefully', async () => {
    const uri = await generatePDF(null, undefined);
    expect(uri).toBe('file:///test.pdf');
  });
});
