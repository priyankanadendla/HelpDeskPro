const test=require('node:test');const assert=require('node:assert/strict');const {slugify,uniqueSlug}=require('../src/knowledgeSlug');
test('normalizes accents and punctuation',()=>assert.equal(slugify('Café & VPN — Setup!'),'cafe-vpn-setup'));
test('creates unused deterministic suffixes',()=>assert.equal(uniqueSlug('VPN Setup',['vpn-setup','vpn-setup-2']),'vpn-setup-3'));