\restrict dbmate

-- Dumped from database version 17.12
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: daily_reconciliation_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.daily_reconciliation_reports (
    id bigint NOT NULL,
    report_date date NOT NULL,
    orders_checked integer DEFAULT 0 NOT NULL,
    orders_backfilled integer DEFAULT 0 NOT NULL,
    gross_total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    net_revenue_amount numeric(12,2) DEFAULT 0 NOT NULL,
    s3_report_key text,
    status text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT daily_reconciliation_reports_status_check CHECK ((status = ANY (ARRAY['completed'::text, 'failed'::text])))
);


--
-- Name: daily_reconciliation_reports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.daily_reconciliation_reports_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: daily_reconciliation_reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.daily_reconciliation_reports_id_seq OWNED BY public.daily_reconciliation_reports.id;


--
-- Name: inventory_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_items (
    shopify_inventory_item_id bigint NOT NULL,
    sku text,
    product_title text,
    variant_title text,
    tracked boolean DEFAULT true NOT NULL,
    requires_shipping boolean DEFAULT true NOT NULL,
    shopify_updated_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: inventory_levels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_levels (
    id bigint NOT NULL,
    shopify_inventory_item_id bigint NOT NULL,
    shopify_location_id bigint NOT NULL,
    location_name text,
    available integer NOT NULL,
    low_stock_threshold integer DEFAULT 10 NOT NULL,
    shopify_updated_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: inventory_levels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inventory_levels_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inventory_levels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.inventory_levels_id_seq OWNED BY public.inventory_levels.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    shopify_order_id bigint NOT NULL,
    order_name text,
    currency character(3) NOT NULL,
    gross_total_amount numeric(12,2) NOT NULL,
    current_total_amount numeric(12,2) NOT NULL,
    paid_amount numeric(12,2) DEFAULT 0 NOT NULL,
    refunded_amount numeric(12,2) DEFAULT 0 NOT NULL,
    net_revenue_amount numeric(12,2) GENERATED ALWAYS AS ((paid_amount - refunded_amount)) STORED,
    financial_status text NOT NULL,
    fulfillment_status text,
    cancelled_at timestamp with time zone,
    is_test boolean DEFAULT false NOT NULL,
    shopify_created_at timestamp with time zone NOT NULL,
    shopify_updated_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: refunds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refunds (
    shopify_refund_id bigint NOT NULL,
    shopify_order_id bigint NOT NULL,
    currency character(3) NOT NULL,
    refund_amount numeric(12,2) NOT NULL,
    note text,
    restock boolean DEFAULT false NOT NULL,
    processed_at timestamp with time zone,
    shopify_created_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migrations (
    version character varying NOT NULL
);


--
-- Name: webhook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webhook_events (
    id bigint NOT NULL,
    webhook_id text NOT NULL,
    event_id text,
    topic text NOT NULL,
    shop_domain text NOT NULL,
    api_version text,
    s3_raw_key text,
    status text NOT NULL,
    error_message text,
    triggered_at timestamp with time zone,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    processed_at timestamp with time zone,
    CONSTRAINT webhook_events_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processed'::text, 'failed'::text])))
);


--
-- Name: webhook_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.webhook_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: webhook_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.webhook_events_id_seq OWNED BY public.webhook_events.id;


--
-- Name: daily_reconciliation_reports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_reconciliation_reports ALTER COLUMN id SET DEFAULT nextval('public.daily_reconciliation_reports_id_seq'::regclass);


--
-- Name: inventory_levels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_levels ALTER COLUMN id SET DEFAULT nextval('public.inventory_levels_id_seq'::regclass);


--
-- Name: webhook_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events ALTER COLUMN id SET DEFAULT nextval('public.webhook_events_id_seq'::regclass);


--
-- Name: daily_reconciliation_reports daily_reconciliation_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_reconciliation_reports
    ADD CONSTRAINT daily_reconciliation_reports_pkey PRIMARY KEY (id);


--
-- Name: daily_reconciliation_reports daily_reconciliation_reports_report_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_reconciliation_reports
    ADD CONSTRAINT daily_reconciliation_reports_report_date_key UNIQUE (report_date);


--
-- Name: inventory_items inventory_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_items
    ADD CONSTRAINT inventory_items_pkey PRIMARY KEY (shopify_inventory_item_id);


--
-- Name: inventory_levels inventory_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_levels
    ADD CONSTRAINT inventory_levels_pkey PRIMARY KEY (id);


--
-- Name: inventory_levels inventory_levels_shopify_inventory_item_id_shopify_location_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_levels
    ADD CONSTRAINT inventory_levels_shopify_inventory_item_id_shopify_location_key UNIQUE (shopify_inventory_item_id, shopify_location_id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (shopify_order_id);


--
-- Name: refunds refunds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_pkey PRIMARY KEY (shopify_refund_id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: webhook_events webhook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_pkey PRIMARY KEY (id);


--
-- Name: webhook_events webhook_events_webhook_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webhook_events
    ADD CONSTRAINT webhook_events_webhook_id_key UNIQUE (webhook_id);


--
-- Name: idx_inventory_levels_available; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_levels_available ON public.inventory_levels USING btree (available);


--
-- Name: idx_orders_shopify_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_shopify_created_at ON public.orders USING btree (shopify_created_at);


--
-- Name: idx_refunds_shopify_order_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refunds_shopify_order_id ON public.refunds USING btree (shopify_order_id);


--
-- Name: idx_webhook_events_status_received_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_webhook_events_status_received_at ON public.webhook_events USING btree (status, received_at DESC);


--
-- Name: inventory_levels inventory_levels_shopify_inventory_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_levels
    ADD CONSTRAINT inventory_levels_shopify_inventory_item_id_fkey FOREIGN KEY (shopify_inventory_item_id) REFERENCES public.inventory_items(shopify_inventory_item_id) ON DELETE CASCADE;


--
-- Name: refunds refunds_shopify_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refunds
    ADD CONSTRAINT refunds_shopify_order_id_fkey FOREIGN KEY (shopify_order_id) REFERENCES public.orders(shopify_order_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict dbmate


--
-- Dbmate schema migrations
--

INSERT INTO public.schema_migrations (version) VALUES
    ('001');
