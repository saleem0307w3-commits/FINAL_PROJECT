/**
 * Starter flow templates.
 *
 * Four pre-canned flows users can clone with one click instead of
 * building from scratch. Each template is a plain JS object describing
 * the same shape `/api/flows` PUT accepts — name, trigger config,
 * entry_node_id, fallback_policy, nodes[] — keyed by a stable
 * `slug`.
 *
 * The clone path (`/api/flows` POST with `template_slug`) creates a
 * NEW flow_row + flow_nodes rows for the user. `node_key`s are kept
 * verbatim (they're stable strings, not UUIDs, so cloning never
 * needs to rewrite edge references).
 *
 * Choosing a single static module over a DB-backed gallery for v1
 * because: (a) the set is small and changes with code releases, not
 * data; (b) keeps templates portable across self-hosted instances
 * without migrations; (c) editing in source is the lowest-friction
 * way to add the next template.
 */

import type {
  CollectInputNodeConfig,
  ConditionNodeConfig,
  HandoffNodeConfig,
  KeywordTriggerConfig,
  SendButtonsNodeConfig,
  SendListNodeConfig,
  SendMessageNodeConfig,
  StartNodeConfig,
} from "./types";

export type FlowTemplateNodeType =
  | "start"
  | "send_message"
  | "send_buttons"
  | "send_list"
  | "collect_input"
  | "condition"
  | "set_tag"
  | "handoff"
  | "end";

export interface FlowTemplateNode {
  node_key: string;
  node_type: FlowTemplateNodeType;
  config:
    | StartNodeConfig
    | SendMessageNodeConfig
    | SendButtonsNodeConfig
    | SendListNodeConfig
    | CollectInputNodeConfig
    | ConditionNodeConfig
    | HandoffNodeConfig
    | Record<string, unknown>;
}

export interface FlowTemplate {
  slug: string;
  name: string;
  description: string;
  /** Used by the gallery to surface a relevant icon. lucide-react name. */
  icon: "MessageSquare" | "HelpCircle" | "UserPlus" | "ShoppingBag";
  trigger_type: "keyword" | "first_inbound_message" | "manual";
  trigger_config: KeywordTriggerConfig | Record<string, unknown>;
  entry_node_id: string;
  nodes: FlowTemplateNode[];
}

// ============================================================
// 1. Welcome menu — the example from the owner's brief
// ============================================================
const WELCOME_MENU: FlowTemplate = {
  slug: "welcome_menu",
  name: "Welcome menu",
  description:
    "Greet customers who type a keyword and route them to the right agent based on whether they're new or existing.",
  icon: "MessageSquare",
  trigger_type: "keyword",
  trigger_config: { keywords: ["support", "help", "hi"], match_type: "contains" },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "welcome" },
    },
    {
      node_key: "welcome",
      node_type: "send_buttons",
      config: {
        text: "Hi! 👋 Welcome to support. Are you an existing customer or new here?",
        footer_text: "Tap a button below to continue.",
        buttons: [
          {
            reply_id: "existing",
            title: "Existing customer",
            next_node_key: "existing_handoff",
          },
          {
            reply_id: "new",
            title: "New customer",
            next_node_key: "new_handoff",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "existing_handoff",
      node_type: "handoff",
      config: {
        note: "Existing customer needs assistance — please check account history before replying.",
      } as HandoffNodeConfig,
    },
    {
      node_key: "new_handoff",
      node_type: "handoff",
      config: {
        note: "New customer — share pricing + onboarding link.",
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 2. FAQ bot — list-message answers, fully automated
// ============================================================
const FAQ_BOT: FlowTemplate = {
  slug: "faq_bot",
  name: "FAQ bot",
  description:
    "Answer common questions automatically. Customer picks a topic from a list; the bot replies with the answer and ends.",
  icon: "HelpCircle",
  trigger_type: "keyword",
  trigger_config: {
    keywords: ["faq", "question", "info"],
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "topics" },
    },
    {
      node_key: "topics",
      node_type: "send_list",
      config: {
        text: "What can I help you with?",
        button_label: "View topics",
        sections: [
          {
            title: "Common questions",
            rows: [
              {
                reply_id: "hours",
                title: "Opening hours",
                next_node_key: "answer_hours",
              },
              {
                reply_id: "pricing",
                title: "Pricing",
                next_node_key: "answer_pricing",
              },
              {
                reply_id: "refunds",
                title: "Refund policy",
                next_node_key: "answer_refunds",
              },
            ],
          },
          {
            title: "Other",
            rows: [
              {
                reply_id: "human",
                title: "Talk to a human",
                next_node_key: "human_handoff",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "answer_hours",
      node_type: "send_message",
      config: {
        text: "We're open Mon–Fri, 9am–6pm local time. Weekend support is limited to urgent issues.",
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "answer_pricing",
      node_type: "send_message",
      config: {
        text: "Our pricing starts at $9/mo. Visit https://example.com/pricing for the full breakdown.",
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "answer_refunds",
      node_type: "send_message",
      config: {
        text: "Refunds are honored within 30 days of purchase. Reply with your order number and we'll process it.",
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "human_handoff",
      node_type: "handoff",
      config: {
        note: "Customer asked to talk to a human from the FAQ bot.",
      } as HandoffNodeConfig,
    },
    {
      node_key: "end",
      node_type: "end",
      config: {},
    },
  ],
};

// ============================================================
// 3. Lead capture — collect_input chain, ends in a handoff
// ============================================================
const LEAD_CAPTURE: FlowTemplate = {
  slug: "lead_capture",
  name: "Lead capture",
  description:
    "Greet first-time inbounds, capture name + email + company, then hand off to sales with the answers in the note.",
  icon: "UserPlus",
  trigger_type: "first_inbound_message",
  trigger_config: {},
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "intro" },
    },
    {
      node_key: "intro",
      node_type: "send_message",
      config: {
        text: "Welcome! 👋 I'll ask a few quick questions so we can get you to the right person.",
        next_node_key: "ask_name",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_name",
      node_type: "collect_input",
      config: {
        prompt_text: "What's your name?",
        var_key: "name",
        next_node_key: "ask_email",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_email",
      node_type: "collect_input",
      config: {
        prompt_text: "Thanks {{vars.name}}! What's your work email?",
        var_key: "email",
        next_node_key: "ask_company",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_company",
      node_type: "collect_input",
      config: {
        prompt_text: "Almost done — what's your company name?",
        var_key: "company",
        next_node_key: "handoff",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "handoff",
      node_type: "handoff",
      config: {
        note: "New lead — name={{vars.name}}, email={{vars.email}}, company={{vars.company}}.",
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 4. Electronics shop — long guided product flow (35 nodes)
// ============================================================
const ELECTRONICS_SHOP: FlowTemplate = {
  slug: "electronics_shop",
  name: "Electronics shop product guide",
  description:
    "A long guided shopping flow for an electronics store: browse categories and 15 products, route by budget and use case, capture lead details, then hand off to sales.",
  icon: "ShoppingBag",
  trigger_type: "keyword",
  trigger_config: {
    keywords: [
      "electronics",
      "shop",
      "laptop",
      "phone",
      "tv",
      "audio",
      "buy",
      "product",
    ],
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "category_list" },
    },
    {
      node_key: "category_list",
      node_type: "send_list",
      config: {
        text: "Welcome to the electronics shop! What are you looking for today?",
        button_label: "Browse products",
        sections: [
          {
            title: "Categories",
            rows: [
              {
                reply_id: "cat_laptops",
                title: "Laptops",
                description: "Work, gaming and student picks.",
                next_node_key: "laptop_list",
              },
              {
                reply_id: "cat_phones",
                title: "Phones",
                description: "Flagship, mid-range and refurbished.",
                next_node_key: "phone_list",
              },
              {
                reply_id: "cat_tvs",
                title: "TVs",
                description: "OLED, QLED and projectors.",
                next_node_key: "tv_list",
              },
              {
                reply_id: "cat_audio",
                title: "Audio",
                description: "Headphones, earbuds and speakers.",
                next_node_key: "audio_list",
              },
              {
                reply_id: "cat_deals",
                title: "Today's deals",
                description: "Limited-time price drops.",
                next_node_key: "deals_list",
              },
              {
                reply_id: "cat_human",
                title: "Talk to sales",
                description: "A person will pick this up.",
                next_node_key: "sales_handoff",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },

    {
      node_key: "laptop_list",
      node_type: "send_list",
      config: {
        text: "Here are our laptop ranges. Which one sounds closest?",
        button_label: "See laptops",
        sections: [
          {
            title: "Laptops",
            rows: [
              {
                reply_id: "lap_ultra",
                title: "Ultrabook 14\"",
                description: "Light, fast, all-day battery.",
                next_node_key: "laptop_ultra",
              },
              {
                reply_id: "lap_gaming",
                title: "Gaming laptop",
                description: "Dedicated graphics and high refresh.",
                next_node_key: "laptop_gaming",
              },
              {
                reply_id: "lap_budget",
                title: "Budget laptop",
                description: "Reliable daily use under 500.",
                next_node_key: "laptop_budget",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "phone_list",
      node_type: "send_list",
      config: {
        text: "Which phone category should I show you?",
        button_label: "See phones",
        sections: [
          {
            title: "Phones",
            rows: [
              {
                reply_id: "ph_flagship",
                title: "Flagship phone",
                description: "Top camera and fastest chip.",
                next_node_key: "phone_flagship",
              },
              {
                reply_id: "ph_mid",
                title: "Mid-range phone",
                description: "Great value for everyday use.",
                next_node_key: "phone_mid",
              },
              {
                reply_id: "ph_refurb",
                title: "Certified refurb",
                description: "Checked, warranted, lower price.",
                next_node_key: "phone_refurb",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "tv_list",
      node_type: "send_list",
      config: {
        text: "Pick a screen type and I'll share the details.",
        button_label: "See TVs",
        sections: [
          {
            title: "TV & projectors",
            rows: [
              {
                reply_id: "tv_oled",
                title: "OLED TV",
                description: "Perfect blacks, great for movies.",
                next_node_key: "tv_oled",
              },
              {
                reply_id: "tv_qled",
                title: "QLED TV",
                description: "Bright rooms and vivid colour.",
                next_node_key: "tv_qled",
              },
              {
                reply_id: "tv_projector",
                title: "Mini projector",
                description: "Big screen in a small room.",
                next_node_key: "tv_projector",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "audio_list",
      node_type: "send_list",
      config: {
        text: "What kind of sound are you after?",
        button_label: "See audio",
        sections: [
          {
            title: "Audio",
            rows: [
              {
                reply_id: "au_head",
                title: "Noise-cancel headphones",
                description: "Focus mode for travel and work.",
                next_node_key: "audio_headphones",
              },
              {
                reply_id: "au_ear",
                title: "Wireless earbuds",
                description: "Pocket-sized everyday audio.",
                next_node_key: "audio_earbuds",
              },
              {
                reply_id: "au_sound",
                title: "Bluetooth soundbar",
                description: "Bigger TV sound in one bar.",
                next_node_key: "audio_soundbar",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "deals_list",
      node_type: "send_list",
      config: {
        text: "These are today's best electronics deals. Which one interests you?",
        button_label: "See deals",
        sections: [
          {
            title: "Deals",
            rows: [
              {
                reply_id: "deal_lap",
                title: "Deal laptop",
                description: "Student favourite, limited stock.",
                next_node_key: "deal_laptop",
              },
              {
                reply_id: "deal_phone",
                title: "Deal phone",
                description: "Save on last season's flagship.",
                next_node_key: "deal_phone",
              },
              {
                reply_id: "deal_tv",
                title: "Deal TV",
                description: "55-inch 4K at a lower price.",
                next_node_key: "deal_tv",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },

    {
      node_key: "laptop_ultra",
      node_type: "send_message",
      config: {
        text: "Great pick — ultrabooks are thin, quiet and built for all-day work. I'll check the lightest models in stock for you.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "laptop_gaming",
      node_type: "send_message",
      config: {
        text: "Nice — gaming laptops here come with dedicated graphics and high-refresh screens. I'll shortlist the best cooling options.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "laptop_budget",
      node_type: "send_message",
      config: {
        text: "Good choice — our budget laptops cover study, email and streaming without the premium price.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "phone_flagship",
      node_type: "send_message",
      config: {
        text: "Flagship phones here have the best cameras and fastest chips. I'll include warranty details in the shortlist.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "phone_mid",
      node_type: "send_message",
      config: {
        text: "Mid-range phones are the sweet spot for most people — strong battery, good cameras, fair price.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "phone_refurb",
      node_type: "send_message",
      config: {
        text: "Certified refurbished phones are inspected, graded and warranty-backed — a smart way to save.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "tv_oled",
      node_type: "send_message",
      config: {
        text: "OLED TVs give perfect blacks and razor-sharp contrast — ideal for films and dim rooms.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "tv_qled",
      node_type: "send_message",
      config: {
        text: "QLED TVs stay bright and colourful, so they're a great fit for living rooms with lots of light.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "tv_projector",
      node_type: "send_message",
      config: {
        text: "Mini projectors are easy to move between rooms — great for movie nights and small apartments.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "audio_headphones",
      node_type: "send_message",
      config: {
        text: "Noise-cancelling headphones are perfect for flights, open offices and focused work.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "audio_earbuds",
      node_type: "send_message",
      config: {
        text: "Wireless earbuds are compact and charge in their case — ideal for everyday carry.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "audio_soundbar",
      node_type: "send_message",
      config: {
        text: "A soundbar makes TV dialogue and music much clearer without a full speaker setup.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "deal_laptop",
      node_type: "send_message",
      config: {
        text: "The deal laptop is one of our most popular student picks this week — stock is limited.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "deal_phone",
      node_type: "send_message",
      config: {
        text: "This phone deal is last season's flagship at a lower price, with the same premium build.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "deal_tv",
      node_type: "send_message",
      config: {
        text: "The 55-inch 4K deal is the best-selling TV in the store right now.",
        next_node_key: "ask_budget",
      } as SendMessageNodeConfig,
    },

    {
      node_key: "ask_budget",
      node_type: "collect_input",
      config: {
        prompt_text: "What's your budget? e.g. under 500, 500-1000, or 1000+.",
        var_key: "budget",
        next_node_key: "budget_condition",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "budget_condition",
      node_type: "condition",
      config: {
        subject: "var",
        subject_key: "budget",
        operator: "contains",
        value: "1000",
        true_next: "premium_path",
        false_next: "standard_path",
      } as ConditionNodeConfig,
    },
    {
      node_key: "premium_path",
      node_type: "send_message",
      config: {
        text: "Perfect — I'll focus on premium models with the longest warranty and best display.",
        next_node_key: "ask_use",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "standard_path",
      node_type: "send_message",
      config: {
        text: "Got it — I'll keep the shortlist focused on the best value in your range.",
        next_node_key: "ask_use",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_use",
      node_type: "collect_input",
      config: {
        prompt_text: "Is this for yourself, a gift, or your business?",
        var_key: "use_case",
        next_node_key: "use_condition",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "use_condition",
      node_type: "condition",
      config: {
        subject: "var",
        subject_key: "use_case",
        operator: "equals",
        value: "gift",
        true_next: "gift_note",
        false_next: "ask_name",
      } as ConditionNodeConfig,
    },
    {
      node_key: "gift_note",
      node_type: "send_message",
      config: {
        text: "Lovely — I'll ask the team to include gift packaging and a price-free receipt.",
        next_node_key: "ask_name",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_name",
      node_type: "collect_input",
      config: {
        prompt_text: "What name should I save this shortlist under?",
        var_key: "name",
        next_node_key: "ask_city",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_city",
      node_type: "collect_input",
      config: {
        prompt_text: "Which city should we check delivery and stock for?",
        var_key: "city",
        next_node_key: "ask_contact",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_contact",
      node_type: "collect_input",
      config: {
        prompt_text: "What's the best number to reach you on?",
        var_key: "phone",
        next_node_key: "confirm_details",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "confirm_details",
      node_type: "send_buttons",
      config: {
        text: "Thanks {{vars.name}}! Should I connect you with a sales specialist now?",
        buttons: [
          {
            reply_id: "talk_sales",
            title: "Talk to sales",
            next_node_key: "sales_handoff",
          },
          {
            reply_id: "done",
            title: "No thanks",
            next_node_key: "end",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "sales_handoff",
      node_type: "handoff",
      config: {
        note: "Electronics shop lead — name={{vars.name}}, city={{vars.city}}, phone={{vars.phone}}, budget={{vars.budget}}, use={{vars.use_case}}.",
      } as HandoffNodeConfig,
    },
    {
      node_key: "end",
      node_type: "end",
      config: {},
    },
  ],
};

// ============================================================
// Registry
// ============================================================

const TEMPLATES: Record<string, FlowTemplate> = {
  welcome_menu: WELCOME_MENU,
  faq_bot: FAQ_BOT,
  lead_capture: LEAD_CAPTURE,
  electronics_shop: ELECTRONICS_SHOP,
};

export function getFlowTemplate(slug: string): FlowTemplate | null {
  return TEMPLATES[slug] ?? null;
}

export function listFlowTemplates(): FlowTemplate[] {
  return Object.values(TEMPLATES);
}
