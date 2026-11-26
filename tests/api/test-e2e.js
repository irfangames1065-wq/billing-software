async function test() {
  try {
    const res = await fetch('https://billing-v3.up.railway.app/api/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quotationNo: "QTN-9999",
        title: "E2E Test",
        date: new Date().toISOString(),
        validUntil: new Date().toISOString(),
        customerId: null,
        status: "Draft",
        htmlContent: "<h1>Testing Save Workflow</h1>",
        totalAmount: null
      })
    });
    
    const text = await res.text();
    console.log("POST Status:", res.status);
    console.log("POST Response:", text);

    if (res.status === 200) {
      const data = JSON.parse(text);
      const id = data.id;

      const getRes = await fetch('https://billing-v3.up.railway.app/api/quotations/' + id);
      const getBody = await getRes.json();
      console.log("GET Status:", getRes.status);
      console.log("GET Content:", getBody.htmlContent);

      const putRes = await fetch('https://billing-v3.up.railway.app/api/quotations/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: "E2E Test Updated",
          htmlContent: "<h1>Updated Workflow</h1>"
        })
      });
      const putText = await putRes.text();
      console.log("PUT Status:", putRes.status);
      console.log("PUT Response:", putText);
    }
  } catch (err) {
    console.error(err);
  }
}
test();
