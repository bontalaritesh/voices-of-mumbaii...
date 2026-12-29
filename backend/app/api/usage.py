from fastapi import APIRouter, HTTPException, Request

router=APIRouter()

@router.get("/usage")
def usage(request: Request):
    if not request.app.state.settings.usage_dashboard_enabled:
        raise HTTPException(404,"Not found")
    return {"mock_mode":request.app.state.settings.mock_mode,
            "currency":"INR","estimate_note":"Approximate pay-as-you-go rates, excluding GST. Failed calls have no estimated charge.",
            **request.app.state.usage.summary()}
