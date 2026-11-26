async function check() {
  try {
    const res = await fetch('https://billing-v3.up.railway.app/api/quotations/2e649c37-b24c-4efa-9e44-f765bc9bbcb6', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quotationNo: "QTN-TEST2",
      })
    });
    
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Response:", text);
  } catch (err) {
    console.error(err);
  }
}
check();
