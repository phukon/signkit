# DEVX-102 · Review a diagnostic report for IT

Support wants to know why Doctor chose a particular signing identity.
A teammate suggests adding all effective Git settings to the support report.

Review the [proposal](../TUTORIAL.md#4350--would-you-approve-this-change)
without running it. Which fields does support actually need? Which could
reveal personal data or local filesystem paths?

In Week 3, define the permitted fields, including nested findings. Verify
that extra input fields stay private and that adding an unapproved field
to the output fails CI. Use fictional data and isolated Git fixtures.
