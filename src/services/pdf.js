import PDFDocument from 'pdfkit';

export function generatePDF(topic, difficulty, questions) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];

    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(22).font('Helvetica-Bold').text('Dev Interview Prep', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(14).font('Helvetica').text(`Topic: ${topic}   |   Level: ${difficulty}`, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#888').text(`Generated: ${new Date().toUTCString()}`, { align: 'center' });
    doc.fillColor('#000');
    doc.moveDown(1);
    doc.moveTo(50, doc.y).lineTo(560, doc.y).stroke();
    doc.moveDown(1);

    questions.forEach((item, i) => {
      doc.fontSize(12).font('Helvetica-Bold').text(`Q${i + 1}. ${item.q}`);
      doc.moveDown(0.3);
      doc.fontSize(11).font('Helvetica').fillColor('#333').text(`Answer: ${item.a}`);
      doc.fillColor('#000');
      doc.moveDown(0.8);
    });

    doc.end();
  });
}
