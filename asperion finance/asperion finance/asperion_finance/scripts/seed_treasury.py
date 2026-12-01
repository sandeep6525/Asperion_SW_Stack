import sqlite3, json

con = sqlite3.connect('data/finance.db')
cur = con.cursor()

# 1. Clean up placeholder test account
cur.execute("DELETE FROM records WHERE module='bank_account' AND json_extract(payload, '$.title') = 'Test A/c'")

# 2. Seed realistic bank accounts if not already seeded
cur.execute("SELECT COUNT(*) FROM records WHERE module='bank_account'")
if cur.fetchone()[0] == 0:
    sample_accounts = [
        {
            'title': 'HDFC Corporate Current A/c (Primary Operating)',
            'owner': 'CFO',
            'bank_name': 'HDFC Bank',
            'account_holder': 'Asperion Digital Technologies Pvt Ltd',
            'account_number': '50200089214432',
            'ifsc': 'HDFC0001234',
            'account_type': 'Current Account',
            'branch': 'BKC Mumbai Corporate Banking Branch',
            'currency': 'INR',
            'opening_balance': 2500000.0,
            'gl_account': '1000',
            'status': 'active',
            'is_restricted': False
        },
        {
            'title': 'ICICI Payment Gateway Escrow A/c',
            'owner': 'CFO',
            'bank_name': 'ICICI Bank',
            'account_holder': 'Asperion Digital Technologies Pvt Ltd - Escrow',
            'account_number': '001105028911',
            'ifsc': 'ICIC0000011',
            'account_type': 'Escrow Reserve Account',
            'branch': 'Nariman Point Mumbai',
            'currency': 'INR',
            'opening_balance': 500000.0,
            'gl_account': '1002',
            'status': 'active',
            'is_restricted': True
        },
        {
            'title': 'State Bank of India - Statutory Tax Remittance A/c',
            'owner': 'Finance Lead',
            'bank_name': 'State Bank of India',
            'account_holder': 'Asperion Digital Technologies Pvt Ltd - Tax A/c',
            'account_number': '38910029381',
            'ifsc': 'SBIN0004567',
            'account_type': 'Tax Clearing Current Account',
            'branch': 'Fort Mumbai Main Branch',
            'currency': 'INR',
            'opening_balance': 200000.0,
            'gl_account': '1003',
            'status': 'active',
            'is_restricted': True
        },
        {
            'title': 'Kotak Liquid Overnight Treasury Yield A/c',
            'owner': 'CFO',
            'bank_name': 'Kotak Mahindra Bank',
            'account_holder': 'Asperion Digital Technologies Pvt Ltd',
            'account_number': '7712903812',
            'ifsc': 'KKBK0000958',
            'account_type': 'Treasury Yield Sweep Account',
            'branch': 'Worli Mumbai',
            'currency': 'INR',
            'opening_balance': 1500000.0,
            'gl_account': '1010',
            'status': 'active',
            'is_restricted': False
        }
    ]
    for b in sample_accounts:
        cur.execute("INSERT INTO records (module, payload, status, version, creator, approver) VALUES (?, ?, ?, 1, ?, ?)",
                    ('bank_account', json.dumps(b), 'approved', 'cfo-approver', 'cfo-approver'))

# 3. Seed gateway settlement records if empty
cur.execute("SELECT COUNT(*) FROM records WHERE module='gateway_escrow'")
if cur.fetchone()[0] == 0:
    settlements = [
        {
            'title': 'Razorpay Settlement Batch #SETTL-20261118-01',
            'owner': 'Payment Gateway Integrator',
            'gateway': 'Razorpay',
            'order_id': 'order_Nvd1982741',
            'transaction_id': 'pay_Nvd1982741991',
            'settlement_id': 'settl_RZP2026111801',
            'customer': 'Apex Edutech / B2C Subscribers Batch A',
            'gross_amount': 250000.0,
            'gateway_fee': 5000.0,
            'gst_on_fee': 900.0,
            'refund_amount': 0.0,
            'net_settlement': 244100.0,
            'settlement_date': '2026-11-18',
            'bank_ref': 'UTR-HDFC-9912048123',
            'status': 'settled',
            'gl_posted': True
        },
        {
            'title': 'Razorpay Settlement Batch #SETTL-20261117-02',
            'owner': 'Payment Gateway Integrator',
            'gateway': 'Razorpay',
            'order_id': 'order_Nva8817231',
            'transaction_id': 'pay_Nva8817231220',
            'settlement_id': 'settl_RZP2026111702',
            'customer': 'YuktiPrep Individual Pro Tier Subscriptions',
            'gross_amount': 180000.0,
            'gateway_fee': 3600.0,
            'gst_on_fee': 648.0,
            'refund_amount': 2400.0,
            'net_settlement': 173352.0,
            'settlement_date': '2026-11-17',
            'bank_ref': 'UTR-HDFC-9912047819',
            'status': 'settled',
            'gl_posted': True
        },
        {
            'title': 'Stripe International USD Settlement Batch #STR-20261116',
            'owner': 'Finance Lead',
            'gateway': 'Stripe',
            'order_id': 'pi_3MtwxX2eZvKYlo2C0',
            'transaction_id': 'ch_3MtwxX2eZvKYlo2C0',
            'settlement_id': 'po_1N1a2b3c4d5e',
            'customer': 'Global NRI Candidates Batch Nov-26',
            'gross_amount': 95000.0,
            'gateway_fee': 2850.0,
            'gst_on_fee': 513.0,
            'refund_amount': 0.0,
            'net_settlement': 91637.0,
            'settlement_date': '2026-11-16',
            'bank_ref': 'UTR-HDFC-882103941',
            'status': 'settled',
            'gl_posted': True
        },
        {
            'title': 'Razorpay Intraday Unsettled Batch #RZP-PEND-19',
            'owner': 'Payment Gateway Integrator',
            'gateway': 'Razorpay',
            'order_id': 'order_Nvz4481923',
            'transaction_id': 'pay_Nvz4481923441',
            'settlement_id': 'settl_PENDING_T1',
            'customer': 'YuktiPrep AI Studio Masterclass Batch C',
            'gross_amount': 60000.0,
            'gateway_fee': 1200.0,
            'gst_on_fee': 216.0,
            'refund_amount': 0.0,
            'net_settlement': 58584.0,
            'settlement_date': '2026-11-19',
            'bank_ref': 'PENDING_BANK_DEPOSIT',
            'status': 'pending',
            'gl_posted': False
        }
    ]
    for s in settlements:
        cur.execute("INSERT INTO records (module, payload, status, version, creator, approver) VALUES (?, ?, ?, 1, ?, ?)",
                    ('gateway_escrow', json.dumps(s), 'approved', 'cfo-approver', 'cfo-approver'))

con.commit()
print("Bank accounts and gateway escrow records seeded successfully.")
