'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function sampleItems() {
  return [
    { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, qty: 2 },
    { id: 2, name: 'Tea', sku: 'TEA', hsn: '0902', price: 50, qty: 1 }
  ];
}

test('CURRENT BEHAVIOUR: pricing uses HSN slabs and applies coupon before GST', function () {
  var totals = pricing.computeTotals(sampleItems(), 'WELCOME');

  assert.equal(totals.subtotal, 250);
  assert.equal(totals.discount, 12.5);
  assert.equal(totals.taxable, 237.5);
  assert.equal(totals.tax, 18.05);
  assert.equal(totals.cgst, 9.03);
  assert.equal(totals.sgst, 9.02);
  assert.equal(totals.total, 255.55);
  assert.deepEqual(totals.lines.map(function (line) { return line.gstPercent; }), [5, 18]);
});

test('invoice uses HSN slabs and applies percentage coupon before GST like order pricing', function () {
  var result = invoice.computeInvoiceFigures({ items: sampleItems(), coupon: 'WELCOME' });

  assert.equal(result.subtotal, 250);
  assert.equal(result.tax, 18.05);
  assert.equal(result.discount, 12.5);
  assert.equal(result.cgst, 9.03);
  assert.equal(result.sgst, 9.02);
  assert.equal(result.total, 255.55);
  assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), [5, 18]);
  assert.deepEqual(result.rows.map(function (row) { return row.lineTax; }), [9.5, 8.55]);
});

test('invoice apportions flat coupon discount before calculating line GST', function () {
  var result = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 400, qty: 1 }],
    coupon: 'FLAT50'
  });

  assert.equal(result.subtotal, 400);
  assert.equal(result.tax, 17.5);
  assert.equal(result.discount, 50);
  assert.equal(result.total, 367.5);
  assert.equal(result.rows[0].lineTax, 17.5);
  assert.equal(result.rows[0].line, 400);
});

test('rendered invoice shows the ledger total without a false reconciliation warning', function () {
  var html = invoice.render({
    id: 42,
    date: '2026-11-29',
    customer: 'Walk-in',
    items: sampleItems(),
    coupon: 'WELCOME',
    total: 255.55
  });

  assert.match(html, /Invoice Total<\/td><td class="r">₹255\.55/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice matches the order pricing total and GST breakdown', function () {
  var items = sampleItems();
  var orderTotals = pricing.computeTotals(items, 'WELCOME');
  var invoiceTotals = invoice.computeInvoiceFigures({ items: items, coupon: 'WELCOME' });

  assert.equal(invoiceTotals.tax, orderTotals.tax);
  assert.equal(invoiceTotals.cgst, orderTotals.cgst);
  assert.equal(invoiceTotals.sgst, orderTotals.sgst);
  assert.equal(invoiceTotals.discount, orderTotals.discount);
  assert.equal(invoiceTotals.total, orderTotals.total);
});
