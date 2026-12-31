import pandas as pd
import streamlit as st
from supabase import create_client

st.title("Conference bookings report")

if "sb" not in st.session_state:
    st.session_state.sb = create_client(st.secrets["SUPABASE_URL"], st.secrets["SUPABASE_KEY"])
sb = st.session_state.sb

if "user" not in st.session_state:
    with st.form("login"):
        email = st.text_input("Email")
        password = st.text_input("Password", type="password")
        if st.form_submit_button("Sign in"):
            try:
                st.session_state.user = sb.auth.sign_in_with_password({"email": email, "password": password}).user
                st.rerun()
            except Exception as e:
                st.error(f"Could not sign in: {e}")
    st.stop()

rows, start = [], 0
while True:  # Supabase returns at most 1000 rows per request by default
    page = sb.table("bookings").select("*").is_("deleted_at", "null").order("id").range(start, start + 999).execute().data
    rows += page
    if len(page) < 1000:
        break
    start += 1000

if not rows:
    st.info("No bookings found.")
    st.stop()

df = pd.DataFrame(rows)
df = df[df["status"] != "Cancelled"].copy()
discount = pd.to_numeric(df["discounted_rate"], errors="coerce").fillna(0)
rate = discount.where(discount > 0, pd.to_numeric(df["function_rate"], errors="coerce").fillna(0))
df["revenue"] = rate * pd.to_numeric(df["delegates"], errors="coerce").fillna(0)

for currency, group in df.groupby(df["currency"].fillna("USD")):
    st.subheader(f"{currency}: {group['revenue'].sum():,.2f} function revenue")
    st.bar_chart(group.groupby("room")["revenue"].sum())
st.dataframe(df[["start_date", "client", "event_name", "room", "delegates", "status", "currency", "revenue"]])
