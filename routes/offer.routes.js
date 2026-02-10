const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

const { pool } = require('../db');
const auth = require('../middleware/auth');

const { generateOfferPdf } = require('../utils/pdfGenerator');
const { generateDocx } = require('../utils/docxGenerator');

/* =======================
   GET LAST OFFER NUMBER
======================= */
router.get('/last-offer', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT offerno
      FROM offers
      ORDER BY createdon DESC
      LIMIT 1
    `);

    res.json({
      success: true,
      lastOfferNo: result.rows[0]?.offerno || ''
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/* =======================
   CHECK EXISTING OFFER
======================= */
router.get('/check/:offerNo/:projectName', async (req, res) => {
  try {
    const { offerNo, projectName } = req.params;

    const result = await pool.query(
      `
      SELECT *
      FROM offers
      WHERE offerno = $1
        AND projectname = $2
      ORDER BY createdon DESC
      LIMIT 1
      `,
      [offerNo, projectName]
    );

    if (!result.rows.length) {
      return res.json({ exists: false });
    }

    res.json({
      exists: true,
      data: result.rows[0]
    });
  } catch (err) {
    console.error('CHECK OFFER ERROR:', err);
    res.status(500).json({ error: err.message });
  }
});

/* =======================
   SAVE OFFER + REVISION
======================= */
router.post('/save', async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      offerNo,
      projectName,
      preparedFor,
      offerDate,
      qty,
      amcPrice,
      mandayPrice,
      changeNote
    } = req.body;

    const safeOfferDate = offerDate
      ? new Date(offerDate)
      : new Date();

    await client.query('BEGIN');

    /* 🔹 GET LAST REVISION */
    const revResult = await client.query(
      `
      SELECT MAX(CAST(SUBSTRING(revision FROM 2) AS INT)) AS lastrev
      FROM offerrevisions
      WHERE offerno = $1 AND preparedfor = $2
      `,
      [offerNo, preparedFor]
    );

    let newRevision = 'R0';

    let isUpdate = false;
    
    if (revResult.rows[0].lastrev !== null) {
      newRevision = `R${revResult.rows[0].lastrev + 1}`;
      isUpdate = true;
    }
    
    /* 🔹 DELETE OLD SNAPSHOT */
    /*await client.query(
      `
      DELETE FROM offers
      WHERE offerno = $1 AND preparedfor = $2
      `,
      [offerNo, preparedFor]
    );*/

    /* 🔹 INSERT OFFER */
    const insertOffer = await client.query(
      `
      INSERT INTO offers
      (offerno, projectname, preparedfor, offerdate, revision,
      qty, amcprice, mandayprice, createdon)
      VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
      RETURNING offerid
      `,
      [
        offerNo,
        projectName,
        preparedFor,
        safeOfferDate,
        newRevision,
        qty,
        Number(amcPrice),
        Number(mandayPrice)
      ]
    );

    const offerId = insertOffer.rows[0].offerid;

    /* 🔹 INSERT REVISION HISTORY */
    await client.query(
      `
      INSERT INTO offerrevisions
      (offerno, preparedfor, revision, revdate,
      author, checkedby, changenote, createdon)
      VALUES
      ($1,$2,$3,$4,$5,$6,$7,NOW())
      `,
      [
        offerNo,
        preparedFor,
        newRevision,
        safeOfferDate,
        'AC',
        'SK',
        changeNote || 'Revision update'
      ]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      offerId,
      revision: newRevision,
      message: `Offer saved successfully with revision ${newRevision}`
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('SAVE ERROR:', err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

/* =======================
   REVISION HISTORY
======================= */
router.get('/revisions/:offerNo', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT revision, revdate, author, checkedby, changenote
      FROM offerrevisions
      WHERE offerno = $1
      ORDER BY revdate DESC
      `,
      [req.params.offerNo]
    );

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* =======================
   DOCX DOWNLOAD
======================= */
router.get('/:id/docx', async (req, res) => {
  try {
    const offerRes = await pool.query(
      `SELECT * FROM offers WHERE offerid = $1`,
      [req.params.id]
    );

    if (!offerRes.rows.length) {
      return res.status(404).send('Offer not found');
    }

    const offer = offerRes.rows[0];

    const revs = await pool.query(
      `
      SELECT revision, revdate, author, checkedby, changenote
      FROM offerrevisions
      WHERE offerno = $1
      ORDER BY revdate ASC
      `,
      [offer.offerno]
    );

    const buffer = generateDocx(
      path.join(__dirname, '../templates/template.docx'),
      {
        OFFER_NO: offer.offerno,
        PROJECT_NAME: offer.projectname || '',
        PREPARED_FOR: offer.preparedfor || '',
        OFFER_DATE: offer.offerdate.toLocaleDateString('en-IN'),
        REVISION: offer.revision,
        QTY: offer.qty,
        AMC_PRICE: Number(offer.amcprice).toFixed(2),
        TOTAL_PRICE: (offer.qty * Number(offer.amcprice)).toFixed(2),
        MANDAY_PRICE: Number(offer.mandayprice).toFixed(2),
        REVISION_ROWS: revs.rows.map(r => ({
          REVISION: r.revision || '',
          DATE: r.revdate ? r.revdate.toLocaleDateString('en-IN') : '',
          AUTHOR: r.author || '',
          CHECKED: r.checkedby || '',
          CHANGE: r.changenote || ''
        }))
      }
    );

    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition':
        `attachment; filename="AMC_Offer_${offer.offerno}.docx"`
    });

    res.end(buffer);

  } catch (err) {
    console.error('DOCX ERROR:', err);
    res.status(500).json({ error: err.message });
  }
});

/* =======================
   PDF DOWNLOAD
======================= */
router.get('/:id/pdf', async (req, res) => {
  try {
    const offerRes = await pool.query(
      `SELECT * FROM offers WHERE offerid = $1`,
      [req.params.id]
    );

    if (!offerRes.rows.length) {
      return res.status(404).send('Offer not found');
    }

    const offer = offerRes.rows[0];

    const revs = await pool.query(
      `
      SELECT revision, revdate, author, checkedby, changenote
      FROM offerrevisions
      WHERE offerno = $1
      ORDER BY revision DESC
      `,
      [offer.offerno]
    );

    const revisionRowsHtml = revs.rows.map(r => `
      <tr>
        <td>${r.revision}</td>
        <td>${r.revdate ? r.revdate.toLocaleDateString('en-IN') : ''}</td>
        <td>${r.author || ''}</td>
        <td>${r.checkedby || ''}</td>
        <td>${r.changenote || ''}</td>
      </tr>
    `).join('');

    let html = fs.readFileSync(
      path.join(__dirname, '../templates/offer.html'),
      'utf8'
    );

    html = html
      .replace('{{OFFER_NO}}', offer.offerno)
      .replace('{{PROJECT_NAME}}', offer.projectname)
      .replace('{{PREPARED_FOR}}', offer.preparedfor)
      .replace('{{OFFER_DATE}}', offer.offerdate.toLocaleDateString('en-IN'))
      .replace('{{REVISION}}', offer.revision)
      .replace('{{QTY}}', offer.qty)
      .replace('{{AMC_PRICE}}', Number(offer.amcprice).toFixed(2))
      .replace('{{TOTAL}}', (offer.qty * Number(offer.amcprice)).toFixed(2))
      .replace('{{MANDAY_PRICE}}', Number(offer.mandayprice).toFixed(2))
      .replace('{{REVISION_ROWS}}', revisionRowsHtml);

    const pdf = await generateOfferPdf(html, offer.offerno);

    res.setHeader(
      'Content-Disposition',
      `attachment; filename=AMC_Offer_${offer.offerno}.pdf`
    );
    res.setHeader('Content-Type', 'application/pdf');

    res.end(pdf);

  } catch (err) {
    console.error('PDF ERROR:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
