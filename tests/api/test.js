fetch('http://localhost:3005/api/settings').then(r=>r.json()).then(d=>{console.log(d.store_logo, typeof d.store_logo, d.store_logo.startsWith('\x22'))})
