"""
Model Context Protocol (MCP) Server for Asperion Corporate Finance & YuktiPrep
Adheres to JSON-RPC 2.0 specification for AI agent integration (Claude Desktop, Cursor, Antigravity, Gemini).
Supports standard I/O (stdio) and HTTP JSON-RPC gateway.
"""

import sys
import json
import os
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = os.environ.get('FINANCE_DB', str(ROOT / 'data' / 'finance.db'))

from .store import connect, initialize, statements, post, assemble_report, ACCOUNTS, get_accounts, get_segments, depreciate_all_active_assets, verify_audit_integrity
from .models import ENGINES
from .connectors import CONNECTORS_REGISTRY, process_webhook
from .guardrails import validate_pan, validate_gstin, validate_ifsc, validate_bank_account, get_system_guardrails_report

MCP_TOOLS = [
    {
        "name": "get_financial_statements",
        "description": "Retrieves the complete 3-statement financial report (P&L, Balance Sheet, Statement of Cash Flows) and financial health ratios (Current, Quick, Cash, Debt-to-Equity, Defensive Interval Days) for Asperion Digital Technologies and YuktiPrep.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "segment": {
                    "type": "string",
                    "enum": ["Corporate", "YuktiPrep", "Services"],
                    "description": "Optional segment filter. If omitted, returns consolidated corporate statements."
                }
            }
        }
    },
    {
        "name": "post_journal_entry",
        "description": "Posts a balanced double-entry journal entry to the immutable General Ledger. Enforces debit=credit equality, period-locking checks, and valid Chart of Accounts.",
        "inputSchema": {
            "type": "object",
            "required": ["reference", "day", "entity", "segment", "memo", "lines"],
            "properties": {
                "reference": {"type": "string", "description": "Unique journal reference identifier"},
                "day": {"type": "string", "description": "Transaction date in YYYY-MM-DD format"},
                "entity": {"type": "string", "enum": ["Asperion"], "description": "Legal entity name"},
                "segment": {"type": "string", "enum": ["Corporate", "YuktiPrep", "Services"], "description": "Product segment or cost center"},
                "memo": {"type": "string", "description": "Descriptive accounting memo of the transaction"},
                "lines": {
                    "type": "array",
                    "description": "Array of 2 to 100 debit and credit lines",
                    "items": {
                        "type": "object",
                        "required": ["account"],
                        "properties": {
                            "account": {"type": "string", "description": "Chart of Accounts code (e.g. 1000, 2000, 4000, 5000)"},
                            "debit": {"type": "number", "description": "Debit amount in INR (paise precision)"},
                            "credit": {"type": "number", "description": "Credit amount in INR (paise precision)"}
                        }
                    }
                }
            }
        }
    },
    {
        "name": "run_financial_engine",
        "description": "Runs one of the 35 transparent analytical and planning engines (e.g., saas-growth, cap-table-waterfall, working-capital, ai-compute, bank-reconciliation, cash-sweep, investor-returns, stakeholder-perspectives, thought-leadership).",
        "inputSchema": {
            "type": "object",
            "required": ["engine", "parameters"],
            "properties": {
                "engine": {"type": "string", "description": "Engine identifier string"},
                "parameters": {"type": "object", "description": "Input parameter dictionary required by the selected engine"}
            }
        }
    },
    {
        "name": "reconcile_bank_account",
        "description": "Performs an automated Bank Reconciliation Statement (BRS) calculation comparing general ledger cash against an official bank statement balance.",
        "inputSchema": {
            "type": "object",
            "required": ["gl_cash_balance", "bank_statement_balance"],
            "properties": {
                "gl_cash_balance": {"type": "number", "description": "General ledger book cash balance"},
                "bank_statement_balance": {"type": "number", "description": "Bank statement closing balance"},
                "unpresented_cheques_or_payouts": {"type": "number", "description": "Payouts issued but not yet cleared by bank"},
                "uncleared_deposits": {"type": "number", "description": "Receipts deposited but not yet cleared by bank"},
                "unbooked_bank_charges": {"type": "number", "description": "Bank charges not yet recorded in GL"},
                "unbooked_bank_interest": {"type": "number", "description": "Interest credit not yet recorded in GL"}
            }
        }
    },
    {
        "name": "assemble_publication_report",
        "description": "Compiles a complete publication-ready report pack for Monthly, Quarterly, Bi-Annual, or Annual cadences across Investor, Board, Management, or Statutory profiles.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "period_type": {"type": "string", "enum": ["monthly", "quarterly", "biannual", "annual"]},
                "period": {"type": "string", "description": "Period string (e.g., '2026-11', 'Q4 FY26', 'H1 FY26', 'FY 2025-26')"},
                "profile": {"type": "string", "enum": ["investor", "board", "management", "statutory"]}
            }
        }
    },
    {
        "name": "trigger_connector_sync",
        "description": "Simulates or triggers an event sync across external connectors (Razorpay, Stripe, HDFC Bank, ICICI Escrow, AWS CloudWatch, OpenAI, or YuktiPrep LMS).",
        "inputSchema": {
            "type": "object",
            "required": ["provider", "payload"],
            "properties": {
                "provider": {"type": "string", "enum": ["razorpay", "stripe", "aws", "openai", "yuktiprep"]},
                "payload": {"type": "object", "description": "Webhook or event payload"}
            }
        }
    },
    {
        "name": "depreciate_active_assets",
        "description": "Executes 1-click Companies Act Schedule II monthly depreciation calculation and posting across all active fixed assets.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "day": {"type": "string", "description": "Effective posting date in YYYY-MM-DD format"}
            }
        }
    },
    {
        "name": "verify_audit_hash_chain",
        "description": "Cryptographically verifies unbroken SHA-256 hash chaining across the immutable ledger audit trail and detects any tampered records.",
        "inputSchema": {
            "type": "object",
            "properties": {}
        }
    },
    {
        "name": "validate_statutory_identifier",
        "description": "Validates statutory formats and checksums for Indian tax & banking identifiers (PAN, GSTIN, IFSC, Account Number).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "pan": {"type": "string", "description": "10-character Permanent Account Number"},
                "gstin": {"type": "string", "description": "15-character Goods and Services Tax Identification Number"},
                "ifsc": {"type": "string", "description": "11-character Indian Financial System Code"},
                "account_number": {"type": "string", "description": "9 to 18 digits bank account number"}
            }
        }
    }
]

MCP_RESOURCES = [
    {
        "uri": "finance://statements/current",
        "name": "Current Financial 3-Statements",
        "description": "Consolidated P&L, Balance Sheet, Cash Flow, and Ratios in JSON format",
        "mimeType": "application/json"
    },
    {
        "uri": "finance://coa/accounts",
        "name": "Chart of Accounts (COA)",
        "description": "Full Indian corporate Chart of Accounts dictionary with asset, liability, equity, revenue, and expense codes",
        "mimeType": "application/json"
    },
    {
        "uri": "finance://segments/all",
        "name": "Business Verticals & Product Segments",
        "description": "All registered operating segments and product verticals",
        "mimeType": "application/json"
    },
    {
        "uri": "finance://security/guardrails",
        "name": "Security & Statutory Guardrails Posture",
        "description": "Cryptographic audit integrity, Segregation of Duties, active headers, and statutory invariant status",
        "mimeType": "application/json"
    },
    {
        "uri": "finance://cap-table",
        "name": "Capitalization & Ownership Schedule",
        "description": "Founders, Seed VC, Angel syndicate, and ESOP pool ownership structure",
        "mimeType": "application/json"
    },
    {
        "uri": "finance://statutory/calendar",
        "name": "Statutory Compliance Calendar",
        "description": "GSTR-1, GSTR-3B, TDS Challan 281, Form 26Q, Advance Tax, AOC-4, and MGT-7 corporate due dates",
        "mimeType": "application/json"
    }
]

MCP_PROMPTS = [
    {
        "name": "cfo_monthly_review",
        "description": "Generates a prompt for a comprehensive CFO Monthly Operating Review (MOR) covering runway, burn variance, and AI unit economics.",
        "arguments": [
            {"name": "month", "description": "Month string in YYYY-MM format", "required": False}
        ]
    },
    {
        "name": "investor_update_memo",
        "description": "Generates a prompt to compose a quarterly investor update highlighting YuktiPrep student growth and capital discipline.",
        "arguments": [
            {"name": "quarter", "description": "Quarter string (e.g. Q4 FY26)", "required": False}
        ]
    },
    {
        "name": "statutory_tax_audit",
        "description": "Generates a prompt for reviewing GST ITC reconciliation against GSTR-2B and TDS Challan 281 deposits.",
        "arguments": []
    }
]


def handle_mcp_message(c, req, actor="mcp-client"):
    """
    Core JSON-RPC 2.0 message handler for Model Context Protocol requests.
    """
    msg_id = req.get("id")
    method = req.get("method")
    params = req.get("params", {})

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "serverInfo": {
                    "name": "asperion-finance-mcp",
                    "version": "2.0.0"
                },
                "capabilities": {
                    "tools": {},
                    "resources": {},
                    "prompts": {}
                }
            }
        }

    elif method == "notifications/initialized":
        return None  # Notification requires no response

    elif method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "tools": MCP_TOOLS
            }
        }

    elif method == "tools/call":
        tool_name = params.get("name")
        args = params.get("arguments", {})

        try:
            if tool_name == "get_financial_statements":
                seg = args.get("segment")
                res = statements(c, seg)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "post_journal_entry":
                res = post(c, args, actor)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": f"Journal successfully posted with ID: {res['id']}"
                        }]
                    }
                }

            elif tool_name == "run_financial_engine":
                engine_key = args.get("engine")
                if engine_key not in ENGINES:
                    raise ValueError(f"Unknown engine: {engine_key}")
                res = ENGINES[engine_key](args.get("parameters", {}))
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "reconcile_bank_account":
                res = ENGINES['bank-reconciliation'](args)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "assemble_publication_report":
                res = assemble_report(c, args, actor)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "trigger_connector_sync":
                prov = args.get("provider")
                payload = args.get("payload", {})
                res = process_webhook(c, prov, payload, actor)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "depreciate_active_assets":
                res = depreciate_all_active_assets(c, args.get("day"), actor)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "verify_audit_hash_chain":
                res = verify_audit_integrity(c)
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            elif tool_name == "validate_statutory_identifier":
                res = {}
                if 'pan' in args: res['pan'] = validate_pan(args['pan'])
                if 'gstin' in args: res['gstin'] = validate_gstin(args['gstin'])
                if 'ifsc' in args: res['ifsc'] = validate_ifsc(args['ifsc'])
                if 'account_number' in args: res['account_number'] = validate_bank_account(args['account_number'])
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "result": {
                        "content": [{
                            "type": "text",
                            "text": json.dumps(res, indent=2)
                        }]
                    }
                }

            else:
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "error": {
                        "code": -32601,
                        "message": f"Method not found: {tool_name}"
                    }
                }

        except Exception as e:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "error": {
                    "code": -32000,
                    "message": str(e)
                }
            }

    elif method == "resources/list":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "resources": MCP_RESOURCES
            }
        }

    elif method == "resources/read":
        uri = params.get("uri")
        try:
            if uri == "finance://statements/current":
                content = statements(c)
            elif uri == "finance://coa/accounts":
                content = {k: {"name": v[0], "kind": v[1]} for k, v in get_accounts(c).items()}
            elif uri == "finance://segments/all":
                content = get_segments(c)
            elif uri == "finance://security/guardrails":
                content = get_system_guardrails_report(c)
            elif uri == "finance://cap-table":
                content = {
                    "founders": {"holding_pct": 80.0, "shares": 80000, "instrument": "Common Equity"},
                    "seed_vc": {"holding_pct": 10.0, "shares": 10000, "instrument": "Series Seed CCPS"},
                    "angel_consortium": {"holding_pct": 2.0, "shares": 2000, "instrument": "Series Seed CCPS"},
                    "esop_pool": {"holding_pct": 8.0, "shares": 8000, "instrument": "Option Pool Reserve"}
                }
            elif uri == "finance://statutory/calendar":
                content = ENGINES['statutory-calendar']({})
            else:
                return {
                    "jsonrpc": "2.0",
                    "id": msg_id,
                    "error": {"code": -32002, "message": f"Resource not found: {uri}"}
                }

            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "contents": [{
                        "uri": uri,
                        "mimeType": "application/json",
                        "text": json.dumps(content, indent=2)
                    }]
                }
            }
        except Exception as e:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "error": {"code": -32000, "message": str(e)}
            }

    elif method == "prompts/list":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "prompts": MCP_PROMPTS
            }
        }

    elif method == "prompts/get":
        prompt_name = params.get("name")
        args = params.get("arguments", {})

        if prompt_name == "cfo_monthly_review":
            m = args.get("month", "2026-11")
            prompt_text = f"Review the monthly financial statements and general ledger for Asperion Digital Technologies (YuktiPrep) for {m}. Focus on operating burn variance against the ₹3.5L/mo budget, cash runway, and AI compute cost per student."
        elif prompt_name == "investor_update_memo":
            q = args.get("quarter", "Q4 FY26")
            prompt_text = f"Draft an executive investor update memo for {q}. Detail the milestone of 200 registered students on YuktiPrep, the gross tech margin of 82.5%, the strict adherence to the ₹12 Lakhs development envelope, and strategic priorities for the upcoming institutional round."
        elif prompt_name == "statutory_tax_audit":
            prompt_text = "Perform an Indian statutory tax and regulatory audit checklist. Verify GST ITC ledger (Account 1300) set-off eligibility, TDS Challan 281 monthly deposit status, and upcoming MCA21 annual filing schedules."
        else:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "error": {"code": -32601, "message": f"Prompt not found: {prompt_name}"}
            }

        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "messages": [{
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": prompt_text
                    }
                }]
            }
        }

    else:
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "error": {
                "code": -32601,
                "message": f"Method not supported: {method}"
            }
        }


def run_stdio_server():
    """
    Standard input/output JSON-RPC 2.0 loop for Model Context Protocol (MCP) clients.
    """
    initialize(DB_PATH)
    with connect(DB_PATH) as c:
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
                resp = handle_mcp_message(c, req, actor="mcp-stdio")
                if resp is not None:
                    sys.stdout.write(json.dumps(resp) + "\n")
                    sys.stdout.flush()
            except Exception as e:
                err_resp = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": f"Parse error: {str(e)}"}
                }
                sys.stdout.write(json.dumps(err_resp) + "\n")
                sys.stdout.flush()


if __name__ == "__main__":
    run_stdio_server()

