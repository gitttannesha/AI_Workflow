from dataclasses import dataclass
from typing import Protocol


class LLMError(Exception):
    """The provider could not be reached or returned an error."""


@dataclass
class LLMResult:
    text: str
    input_tokens: int = 0
    output_tokens: int = 0


class LLMClient(Protocol):
    provider: str
    model: str

    def complete(self, system: str, prompt: str) -> LLMResult: ...
